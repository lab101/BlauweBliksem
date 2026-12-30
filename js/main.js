import * as THREE from 'three/webgpu';
import { ColorGrade, showMotion } from './post-processing.js';
import { EngineView } from './engine-view.js';
import { MotionBlur } from './motion-blur.js';
import { SpeedLines } from './speed-lines.js';
import { SunShafts } from './sun-shafts.js';
import { QualitySettings } from './quality-settings.js';
import { createQualityPanel } from './quality-panel.js';
import { RenderQuality } from './render-quality.js';
import { FrameKeeper } from './frame-keeper.js';
import { RoadRoutes } from './road-routes.js';
import { createBuiltUp } from './built-up.js';
import { getLocationLabel, isTypingInField, ROADS, NYC_LANDMARKS, TELEPORT_LOCATIONS } from './city-config.js';
import { buildCityGrid } from './city-grid.js';
import { buildBoroughs } from './boroughs.js';
import { buildLandmarks } from './landmarks.js';
import { buildCityBlocks } from './buildings.js';
import { bakeSkyLight } from './sky-light.js';
import { createShopDoors } from './shop-doors.js';
import { placeShopPots } from './shop-pots.js';
import { createLawnBlades } from './lawn-blades.js';
import { createStreetPlants } from './street-plants.js';
import { createShopVisits } from './shop-visits.js';
import { createParcelRounds } from './parcel-rounds.js';
import { busStopSites } from './bus-stop-sites.js';
import { createBusShelters } from './bus-shelters.js';
import { createTrafficSigns } from './traffic-signs.js';
import { createVentSteam } from './vent-steam.js';
import { roadFinds } from './road-finds.js';
import { createRoadBumps } from './road-bumps.js';
import { createSidewalkIron } from './sidewalk-iron.js';
import { createBusStops } from './bus-stops.js';
import { createBreakdowns } from './breakdowns.js';
import { createCoffeeCorners } from './coffee-corners.js';
import { createScaffolds, scaffoldSites } from './scaffolds.js';
import { createTourists } from './tourists.js';
import { danceSites, hotDogSites } from './street-show-sites.js';
import { prand } from './random.js';
import { baking, loaded } from './saved.js';
import { markStill } from './still.js';
import { createNear } from './near.js';
import { createShopScenes } from './shop-scenes.js';
import { shopSceneSites } from './shop-scene-sites.js';
import { StreetMusic } from './street-music.js';
import { createBusDoors } from './bus-doors.js';
import { createDogs } from './dogs.js';
import { createShopRooms } from './shop-rooms.js';
import { bakeShopPictures } from './shop-pictures.js';
import { EVENING, shopNightFactor } from './tsl-materials.js';
import { buildStreetDetails } from './street-details.js';
import { createTrafficSystem, createHighwayTraffic } from './traffic.js';
import { buildRoadPaint } from './road-paint.js';
import { SHOOTS_WITH_SPACE, ThirdPersonControllerManager } from './controllers.js';
import { TouchControls } from './touch-controls.js';
import { GamepadControls } from './gamepad-controls.js';
import { WheelConnection } from './wheel-connection.js';
import { WheelControls } from './wheel-controls.js';
import { WheelPanel } from './wheel-panel.js';
import { WheelSettings } from './wheel-settings.js';
import { INPUT_NAMES } from './wheel-buttons.js';
import { createBreakables } from './breakables.js';
import { createSiteFinder } from './site-finder.js';
import { createDebrisParticles } from './debris-particles.js';
import { createDonuts } from './donuts.js';
import { createCarExplosions } from './car-explosions.js';
import { FatalCrash } from './fatal-crash.js';
import { createParkedCars } from './parked-cars.js';
import { Meter, showMeter } from './ability-meters.js';
import { showDonuts } from './donut-meter.js';
import { CameraShake, crashShake } from './camera-shake.js';
import { createPickups } from './pickups.js';
import { createCarShowcase } from './car-switch-item.js';
import { HALF, depotColliders, depots, onFrontage } from './depot-layout.js';
import { DepotModels } from './depot-model.js';
import { createDepotVisits } from './depot-visits.js';
import { curbPlan, CAR, BIKES, DECK } from './curb-plan.js';
import { createCurbParking } from './curb-parking.js';
import { createCurbVisits } from './curb-visits.js';
import { createParkedBikes } from './parked-bikes.js';
import { createStreetDecks, deckSites } from './street-decks.js';
import { breakableSites } from './breakable-sites.js';
import { createRoadPaintChunkBuilder } from './road-paint.js';
import { createFlowerTrail } from './flower-trail.js';
import { TreatMarkers } from './map-treats.js';
import { createCreatureBattle } from './creature-battle.js';
import { createPoliceForce } from './police-force.js';
import { PoliceMarkers } from './map-police.js';
import { createExoticBird } from './exotic-bird.js';
import { createArcadeSounds } from './arcade-sounds.js';
import { createVehicleHorn } from './vehicle-horns.js';
import { CreatureMarkers } from './map-creatures.js';
import { cityDecks, tunnelMouths } from './decks.js';
import { throughTunnel } from './road-tunnel.js';
import { Boost, showBoost } from './boosts.js';
import { createCandyBurst } from './candy-burst.js';
import { createHelicopterRide } from './helicopter-ride.js';
import { createBikerGang } from './biker-gang.js';
import { createCarDents } from './car-dents.js';
import { GangRevenge } from './gang-revenge.js';
import { createCandyCannon } from './candy-cannon.js';
import { createPortals } from './portals.js';
import { callingPlaces } from './calling-places.js';
import { createCityJobs } from './city-jobs.js';
import { createOilSlicks } from './oil-slicks.js';
import { GEO } from './nyc-geodata.js';
import { Stadium } from './stadium.js';
import { createGarages } from './garages.js';
import { GARAGE_SITES } from './garage-sites.js';
import { createGarageShop } from './garage-shop.js';
import { SHOP_ITEMS } from './shop-items.js';
import { Upgrades } from './upgrades.js';
import { dressCars } from './car-looks.js';
import { Cash, showCash } from './cash.js';
import { PortalMarkers } from './map-portals.js';
import { getIslandBoundsAtZ } from './city-config.js';
import { RoundStart } from './round-start.js';
import { PORTAL_SITES } from './portal-sites.js';
import { createFlashMessage } from './flash-message.js';
import { Cockpits } from './cockpits.js';
import { createSpeedometer } from './speedometer.js';
import { createTyreMarks } from './tyre-marks.js';
import { createNitroFlames } from './nitro-flames.js';
import { createTruckExhaust } from './truck-exhaust.js';
import { Radio } from './radio.js';
import { CameraSystem, CAMERA_PRESETS } from './cameras.js';
import { LightingSystem } from './lighting.js';
import { NYCMapSystem } from './nyc-map.js';
import { setupSceneCulling, updateSceneCulling } from './scene-culling.js';
import { CityAudioSystem } from './audio-system.js';
import { MapMenu } from './map-menu.js';
import { goTo } from './maps.js';
import { MenuInput } from './menu-input.js';
import { setUpPopovers } from './popovers.js';

// Parked vehicles aren't drawn from further than this (m)
const PARKED_RANGE = { cyclist: 250, helicopter: 1500 };
function hideParked({ entities, activeMode }, eye) {
  for (const [mode, range] of Object.entries(PARKED_RANGE)) {
    const { mesh, position } = entities[mode];
    mesh.visible = mode === activeMode || position.distanceToSquared(eye) < range * range;
  }
}

// Application setup, shader warm-up and frame loop.

async function initApp() {
  const container = document.getElementById('canvas-container');
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingStatus = document.getElementById('loading-status');
  const loadingFill = document.getElementById('loading-progress');

  // One progress bar for the whole start-up. Each stage fills a share of it sized after its typical duration (the
  // "[init]" timings logged below, on an M1 MacBook Air; `data` is fetching the code and data before this runs, which
  // the stylesheet animates). The fill glides through a stage as a compositor transition, so it keeps moving while the
  // stage's synchronous work blocks the main thread, at the pace the earlier stages ran at on this machine.
  const STAGE_MS = {
    data: 1800, renderer: 50, lighting: 60, cityGrid: 1800, boroughs: 560, landmarks: 200, blocks: 2100,
    streetDetails: 2200, traffic: 860, roadPaint: 170, controllers: 50, culling: 730, ui: 50, postFX: 60,
    compile: 3900, warmup: 1950, gpu: 300
  };
  const stageNames = Object.keys(STAGE_MS);
  const totalStageMs = stageNames.reduce((sum, name) => sum + STAGE_MS[name], 0);
  const loadingStartedAt = performance.now();
  let loadingStage = { from: 0, to: STAGE_MS.data / totalStageMs };

  const setLoadingProgress = (p, seconds = 0.3) => {
    if (!loadingFill) return;
    loadingFill.style.animation = 'none';
    loadingFill.style.transition = `transform ${seconds}s ${seconds > 0.3 ? 'linear' : 'ease'}`;
    loadingFill.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
  };
  // Progress through the current stage, for stages that can measure it
  const setStageProgress = (f) => setLoadingProgress(loadingStage.from + (loadingStage.to - loadingStage.from) * f);

  function beginLoadingStage(message, name, glide = true) {
    if (loadingStatus) loadingStatus.textContent = message;
    const index = stageNames.indexOf(name);
    const before = stageNames.slice(0, index).reduce((sum, n) => sum + STAGE_MS[n], 0);
    loadingStage = { from: before / totalStageMs, to: (before + STAGE_MS[name]) / totalStageMs };
    if (!glide) return setLoadingProgress(loadingStage.from);
    const ranMs = before - STAGE_MS.data;
    const pace = ranMs >= 1000 ? Math.min(4, Math.max(0.5, (performance.now() - loadingStartedAt) / ranMs)) : 1;
    setLoadingProgress(loadingStage.to, (STAGE_MS[name] * pace) / 1000);
  }

  async function showLoadingStage(message, name, glide) {
    beginLoadingStage(message, name, glide);
    if (document.hidden) return;
    // Let the label paint before synchronous work. The timeout also lets hidden tabs keep loading.
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 100);
      requestAnimationFrame(() => {
        clearTimeout(timeout);
        setTimeout(resolve, 0);
      });
    });
  }

  await showLoadingStage('Initializing graphics...', 'renderer');
  // The light and shadows of the city, read while it is being built
  const readLight = baking ? null : new Promise((resolve) => {
    const reader = new Worker(new URL('./baked-light-worker.js', import.meta.url), { type: 'module' });
    reader.onmessage = ({ data }) => { resolve(data); reader.terminate(); };
    reader.onerror = () => resolve({ error: 'no worker' });
  });

  // 1. Initialize Three.js WebGPURenderer with 32-bit float reversedDepthBuffer.
  const renderer = new THREE.WebGPURenderer({
    antialias: false,
    powerPreference: 'high-performance',
    reversedDepthBuffer: true,
  });
  renderer.setPixelRatio(1.0);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;

  // Start-up phase timings (logged once as "[init] ...") to keep load-time regressions traceable
  let initTimings = [];
  let initMark = performance.now();
  const markInit = (label) => {
    const now = performance.now();
    initTimings.push(`${label} ${Math.round(now - initMark)}ms`);
    initMark = now;
  };

  await renderer.init();
  // WebGPU only: on the WebGL2 fallback the city runs at a fraction of the frame rate and its people, whose poses are
  // read from a storage buffer, are not drawn
  if (!renderer.backend.isWebGPUBackend) {
    renderer.dispose();
    renderer.domElement.remove();
    if (loadingFill) loadingFill.parentElement.style.visibility = 'hidden';
    if (loadingStatus) loadingStatus.textContent = 'Blauwe Bliksem Race Game needs WebGPU, which this browser does not have. Try a recent Chrome, Edge or Safari.';
    return;
  }
  markInit('renderer');

  // 2. Scene, atmosphere and lighting
  await showLoadingStage('Creating sky and environment lighting...', 'lighting');
  const scene = new THREE.Scene();
  const lightingSystem = new LightingSystem(scene);
  markInit('lighting');

  // 3. Build Manhattan Geography, Iconic Landmarks, Blocks, Street Details & Traffic
  await showLoadingStage('Building streets, parks and waterfronts...', 'cityGrid');
  await loaded;
  const cityGrid = buildCityGrid(scene);
  markInit('cityGrid');
  await showLoadingStage('Building bridges and surrounding boroughs...', 'boroughs');
  const boroughs = buildBoroughs(scene, { sidewalks: cityGrid.sidewalks });
  markInit('boroughs');
  await showLoadingStage('Building landmarks...', 'landmarks');
  const { colliders: landmarkColliders } = buildLandmarks(scene);
  const stadium = new Stadium(scene, shopNightFactor());
  markInit('landmarks');
  await showLoadingStage('Generating building footprints and facades...', 'blocks');
  const cityBlocks = buildCityBlocks(scene, landmarkColliders);
  markInit('blocks');
  const allColliders = [...landmarkColliders, ...stadium.colliders, ...depotColliders(), ...cityBlocks.colliders, ...boroughs.colliders, ...(cityGrid.colliders || [])];

  await showLoadingStage('Placing trees, streetlights and street furniture...', 'streetDetails');
  const streetDetails = buildStreetDetails(scene, allColliders);
  markInit('streetDetails');
  await showLoadingStage('Creating traffic and pedestrian routes...', 'traffic');
  // Buildings turned along non-grid streets have oriented colliders whose world bounds reach past their lots: they stay
  // inside the property line anyway, so the road network (lanes & sidewalks) doesn't need them.
  // Elevated building sections that clear even a bus don't obstruct ground traffic.
  const trafficSystem = createTrafficSystem(scene, cityGrid.sidewalks, [
    ...cityGrid.footprints,
    ...streetDetails.footprints,
    ...allColliders.filter((c) => !c.obb && (c.minY ?? 0) < 3.5)
  ], streetDetails.signalIntersections);
  markInit('traffic');
  const highwayTraffic = createHighwayTraffic(scene, cityGrid.highwayLanes);
  await showLoadingStage('Adding road markings...', 'roadPaint');
  buildRoadPaint(scene, trafficSystem.network, cityGrid.roadPaint);
  markInit('roadPaint');

  // 4. Initialize Third-Person Controllers (Person, Car, Cyclist, Helicopter) & Multi-Camera System
  await showLoadingStage('Preparing player, vehicles and controls...', 'controllers');
  const controllerManager = new ThirdPersonControllerManager(scene, [...allColliders.filter((c) => !c.deck), ...cityDecks.walls]);
  controllerManager.hills = stadium;
  // People knocked down land on the same ground as the player and bounce off the same buildings & street furniture
  const world = {
    ground: (x, z, y) => controllerManager.getGroundHeight(x, z, 'person', y),
    colliders: (x, z, r) => controllerManager.nearColliders(x, z, r),
    contact: (c, x, y, z, r, out) => controllerManager.sphereContact(c, x, y, z, r, out)
  };
  trafficSystem.setWorld(world);
  bakeShopPictures(renderer);
  const shopRooms = createShopRooms(scene, cityBlocks.allBlocks);
  const shopDoors = createShopDoors(scene, cityBlocks.allBlocks, shopNightFactor());
  trafficSystem.setVisits(createShopVisits(shopDoors, trafficSystem.network.walkable));
  const parcelRounds = createParcelRounds({
    vans: trafficSystem.cars.filter((car) => car.bodyType === 'parcel'), doors: shopDoors, network: trafficSystem.network,
    guests: trafficSystem.guests, player: trafficSystem.player, ground: world.ground
  });
  const flowerTrail = createFlowerTrail({ scene, vans: trafficSystem.cars.filter((car) => car.pipe), groundAt: world.ground, player: () => trafficSystem.player });
  const clearOf = createSiteFinder(streetDetails.treeField);
  const touch = {};
  const busStops = createBusStops({
    sites: busStopSites(trafficSystem.network.edges, (x, z, r) => clearOf(x, z, r) && !onFrontage(x, z, 6)
      && !world.colliders(x, z, r + 1).some((c) => world.contact(c, x, world.ground(x, z) + 1, z, r, touch)), world.ground),
    buses: trafficSystem.buses, network: trafficSystem.network, shops: shopDoors, guests: trafficSystem.guests, player: trafficSystem.player,
    height: world.ground, doors: createBusDoors(scene)
  });
  createBusShelters(scene, busStops.sites);
  createTrafficSigns(scene, trafficSystem.network.edges);
  const inRoad = roadFinds(trafficSystem.network.edges, (x, z) => Math.abs(world.ground(x, z)) < 0.03), roadIron = createSidewalkIron(inRoad, streetDetails.sidewalkIron.mesh.material);
  scene.add(roadIron.mesh);
  const freeSpot = (x, z, r) => clearOf(x, z, r) && !onFrontage(x, z, r) && Math.abs(world.ground(x, z) - 0.22) < 0.05 && !world.colliders(x, z, r + 1).some((c) => world.contact(c, x, world.ground(x, z) + 1, z, r, touch));
  // Cars, motorbikes and restaurant decks along the curbs
  const { network } = trafficSystem, hydrants = breakableSites.filter(({ kind }) => kind === 'hydrant');
  const stops = createNear(busStops.sites), hydrantsNear = createNear(hydrants), garagesNear = createNear(GARAGE_SITES), lotsNear = createNear(streetDetails.parking), depotsNear = createNear(depots);
  const curbs = curbPlan({
    edges: network.edges, height: world.ground, clear: (x, z) => network.isRoadClear(x, z, 0.05), free: freeSpot, doors: shopDoors,
    taken: (x, z) => stops.within(x, z, 20) || hydrantsNear.within(x, z, 2.6) || garagesNear.within(x, z, 14) || lotsNear.within(x, z, 26)
      || depotsNear.some(x, z, Math.max(16, HALF + 14), (_, dx, dz) => Math.abs(dx) < 16 && Math.abs(dz) < HALF + 14)
  });
  network.takeCurb([
    ...curbs.lots.flatMap((lot) => lot.spaces).map((s) => ({ x: s.x, z: s.z, dx: s.e.dx, dz: s.e.dz, long: CAR.long - 1, wide: 1.9 })),
    ...curbs.rows.map((row) => ({ ...row, wide: BIKES.wide })), ...curbs.decks.map((d) => ({ x: d.x + d.nx * DECK.wide / 2, z: d.z + d.nz * DECK.wide / 2, dx: d.dx, dz: d.dz, long: DECK.long, wide: DECK.wide }))
  ]);
  createCurbParking(scene, curbs, createRoadPaintChunkBuilder('CurbParking', { cullDistance: 500 }));
  const streetDecks = controllerManager.streetDecks = createStreetDecks({ scene, decks: curbs.decks, night: shopNightFactor() });
  const curbVisits = createCurbVisits({ cars: trafficSystem.cars, gaps: curbs.gaps, player: trafficSystem.player });
  console.info(`[curbs] ${curbs.decks.length} decks, ${curbs.spaces.length} spaces, ${curbs.rows.length} rows of bikes, ${curbs.gaps.length} gaps`);
  const ventSteam = createVentSteam(scene, streetDetails.vents);
  const cartSteam = createVentSteam(scene, streetDetails.carts.map((cart) => ({ x: cart.x, y: cart.y + 1.05, z: cart.z, off: () => cart.broken })), { wide: 0.3, high: 1.1, size: 0.3 });
  const depotModels = new DepotModels(scene, trafficSystem, shopNightFactor()), depotVisits = createDepotVisits({ traffic: trafficSystem, models: depotModels });
  trafficSystem.setRounds({
    update(dt) {
      depotVisits.update(dt);
      depotModels.update(dt, trafficSystem.player, EVENING);
      parcelRounds.update(dt);
      busStops.update(dt);
      flowerTrail.update(dt);
      curbVisits.update(dt);
      shopScenes?.update(dt);
      breakdowns?.update(dt);
      tourists?.update(dt);
      scaffolds?.update(dt, trafficSystem.player.x, trafficSystem.player.z);
      coffeeCorners?.update(dt, trafficSystem.player.x, trafficSystem.player.z);
    }
  });
  trafficSystem.setDogs(createDogs(scene, trafficSystem.player));
  // The car of last time, at a new place
  const roundStart = new RoundStart(trafficSystem.network.edges, PORTAL_SITES, window.localStorage);
  function placePlayers({ x, z, heading }) {
    const active = controllerManager.activeMode;
    const sin = Math.sin(heading), cos = Math.cos(heading);
    // The car on the road, the walker and the bicycle on the pavement beside it
    for (const [mode, ahead, right] of [['car', 0, 0], ['person', 4, 8], ['cyclist', -4, 8]]) {
      controllerManager.setMode(mode);
      controllerManager.teleportActiveTo(x + sin * ahead - cos * right, z + cos * ahead + sin * right, heading);
    }
    controllerManager.setMode(active);
  }
  try {
    const saved = JSON.parse(localStorage.getItem('nyc-player-state'));
    if (saved?.version === 1) {
      const car = controllerManager.entities.car.cars.find(({ kind, special }) => kind === saved.car && !special);
      if (car) controllerManager.setCar(car);
    }
  } catch { /* Missing or unavailable storage does not prevent playing. */ }
  controllerManager.setMode('car');
  placePlayers(roundStart.next());

  function savePlayerState() {
    try {
      localStorage.setItem('nyc-player-state', JSON.stringify({ version: 1, car: controllerManager.entities.car.kind }));
    } catch { /* Storage may be disabled or full. */ }
  }

  const cameraSystem = new CameraSystem(container, controllerManager);
  const touchControls = new TouchControls(controllerManager);
  const soundButton = document.getElementById('btn-sound');
  let shopScenes = null, breakdowns = null, tourists = null, scaffolds = null, coffeeCorners = null;
  const audioSystem = new CityAudioSystem({ controllerManager, trafficSystem, highwayTraffic, streetDetails }, {
    onStateChange: updateSoundButton
  });
  function updateSoundButton() {
    if (!soundButton) return;
    soundButton.disabled = !audioSystem.supported;
    soundButton.setAttribute('aria-pressed', String(audioSystem.enabled));
    soundButton.setAttribute('aria-label', audioSystem.enabled ? 'Mute sound' : 'Enable sound');
    soundButton.title = audioSystem.supported ? `${audioSystem.enabled ? 'Mute' : 'Enable'} sound [N]` : 'Web Audio is unavailable';
    soundButton.querySelector('use').setAttribute('href', audioSystem.enabled ? '#i-sound' : '#i-sound-off');
  }
  soundButton?.addEventListener('click', () => audioSystem.setEnabled(!audioSystem.enabled));
  updateSoundButton();
  // The desktop app may play sound without a click first
  if (navigator.userAgent.includes('Electron')) audioSystem.setEnabled(true);
  // pagehide also covers navigation away on mobile; preserve the context across back-forward cache restores.
  window.addEventListener('pagehide', (event) => {
    savePlayerState();
    if (!event.persisted) audioSystem.dispose();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePlayerState(); });
  markInit('controllers');

  // Island-wide static geometry: chunk & distance-cull the small props, shadow stand-ins for the big casters
  // (scene-culling.js)
  await showLoadingStage('Preparing scene visibility and shadows...', 'culling');
  const cullingRoots = ['ManhattanCityGrid', 'ManhattanCityBlocks', 'ManhattanStreetDetails', 'ManhattanLandmarks', 'Boroughs', 'RoadMarkings', 'BusShelters', 'TrafficSigns', 'CurbParking', 'StreetDecks']
    .map((name) => scene.getObjectByName(name))
    .filter(Boolean);
  setupSceneCulling(scene, cullingRoots, lightingSystem.sunLight.shadow, cameraSystem.camera);

  placeShopPots(cityBlocks.allBlocks);
  const updateStreetPlants = createStreetPlants(scene);
  const lawns = createLawnBlades({ scene, roots: ['ManhattanCityGrid', 'ManhattanLandmarks'].map((name) => scene.getObjectByName(name)) });

  // Street objects that break, and what flies around when they do
  const shake = new CameraShake();
  // The monster truck coming down on its front wheels
  const monster = controllerManager.entities.car.cars.find(({ kind }) => kind === 'monster');
  monster.motion.onLand = (strength) => {
    const { position: { x, y, z }, heading } = controllerManager.entities.car, sin = Math.sin(heading), cos = Math.cos(heading), axle = monster.wheelbase / 2;
    shake.add(0.65 * strength);
    sounds('thud', strength);
    for (const side of [-monster.track, monster.track]) {
      particles.dust(Math.round(16 * strength), {
        x: x + sin * axle + cos * side, y: y + 0.12, z: z + cos * axle - sin * side, spread: 0.45, burst: 2.4, vy: 0.5,
        size: [0.5, 0.9], grow: 2.6, alpha: 0.38, drag: 2.4, life: [0.6, 1.2], color: 0x9c958a, end: 0xc8c2b6
      });
    }
  };
  let dirtDue = 0;
  stadium.events = {
    onLand(strength, car) {
      const { position: { x, y, z }, heading, halfWidth, halfLength, mass } = car, sin = Math.sin(heading), cos = Math.cos(heading);
      shake.add(0.6 * strength);
      sounds('thud', Math.min(1, strength * (0.5 + mass / 6000)));
      for (const end of [-0.65, 0.65]) for (const side of [-1, 1]) {
        particles.dust(Math.round(6 + 14 * strength), {
          x: x + sin * end * halfLength + cos * side * halfWidth, y: y + 0.15, z: z + cos * end * halfLength - sin * side * halfWidth, spread: 0.5, burst: 1.5 + 2.5 * strength, vy: 0.6,
          size: [0.6, 1.2], grow: 2.6, alpha: 0.42, drag: 2.2, life: [0.7, 1.5], color: 0x7d5a3c, end: 0xa88a6a
        });
      }
      particles.chunks(Math.round(24 * strength), { x, y: y + 0.1, z, ground: y, spread: halfLength, rise: 0.1, burst: 4, up: 5, size: [0.05, 0.16], colors: [0x4a2f1c, 0x6b4629, 0x3a2415] });
    },
    onJump(long, best) {
      flash(`${long} m`, best ? 'nitro' : 'donuts');
      if (best) sounds('stars', 0.6);
    },
    // Always in the monster truck, for who drives in
    onEnter() {
      const { car } = controllerManager.entities;
      if (car.kind === 'monster' || controllerManager.held || ride.active) return;
      controllerManager.takeCar(car.cars.find((one) => one.kind === 'monster'));
      if (elMode) elMode.textContent = car.label;
      sounds('portal');
      flash(car.label, 'switch');
    },
    onHoop(x, y, z) {
      flash('Fire Jump', 'x3');
      sounds('stars', 0.7);
      shake.add(0.25);
      particles.sparks(90, { x, y, z, ground: 0.3, spread: 3.4, burst: 9, up: 6, life: [0.5, 1.4] });
      particles.flames(26, { x, y, z, spread: 3, burst: 3, vy: 2, size: [0.7, 1.3], grow: 1.4, alpha: 0.7, life: [0.25, 0.6], color: 0xffb347, end: 0xff2a00 });
    },
    onCrush(x, y, z) {
      shake.add(0.35);
      audioSystem.onCollision({ a: controllerManager.entities.car, b: stadium, kind: 'vehicle', x, y, z, nx: 0, ny: 1, nz: 0, speed: 14 });
      particles.chunks(34, { x, y, z, ground: 0.3, spread: 1, burst: 5, up: 5, size: [0.03, 0.12], colors: [0xbfd8e2, 0x9fb8c4, 0x2a2c30, 0x8c8f94] });
      particles.sparks(14, { x, y, z, ground: 0.3, spread: 0.8, burst: 6, up: 5 });
    },
    onDirt(dt, car) {
      const { position: { x, y, z }, heading, speed, track } = car, sin = Math.sin(heading), cos = Math.cos(heading), pace = Math.abs(speed), back = -Math.sign(speed) * (car.wheelbase / 2);
      const spin = pace + (controllerManager.nitro ? 14 : 0), heavy = Math.min(1.5, car.mass / 3200);
      dirtDue += dt * Math.min(60, spin * 3);
      for (; dirtDue > 1; dirtDue--) {
        const side = Math.random() < 0.5 ? -track : track, at = { x: x + sin * back + cos * side, z: z + cos * back - sin * side };
        particles.dust(1, { ...at, y: y + 0.45, spread: 0.4, burst: 1.4, vy: 1.6, vx: sin * speed * 0.72, vz: cos * speed * 0.72, drag: 1, size: [0.7, 1.5], grow: 3.2, alpha: 0.6, life: [0.8, 2], color: 0xb48c62, end: 0xe2cdae });
        // A spray of clods behind the wheels
        particles.chunks(2, {
          ...at, y: y + 0.25, ground: y, spread: 0.24 * heavy, vx: sin * speed * 0.45, vz: cos * speed * 0.45, burst: 1.8, up: 3 + spin * 0.22, life: [0.8, 1.8],
          size: [0.03, 0.07 + 0.08 * heavy], colors: [0x3a2415, 0x4a2f1c, 0x6b4629, 0x2c1a0f]
        });
      }
    }
  };
  const roadBumps = createRoadBumps({ finds: inRoad, car: controllerManager.entities.car, onPothole: (hard) => shake.add(0.1 * hard) });
  const particles = createDebrisParticles(scene);
  const breakables = createBreakables({
    scene, roots: cullingRoots, treeField: streetDetails.treeField, particles, groundAt: world.ground,
    onImpact: (site, x, y, z, speed) => controllerManager.reportCollision(controllerManager.entities.car, site, 'object', x, y, z, 0, 0, 0, speed)
  });
  const addCollider = (collider) => controllerManager.addCollider(collider), { nodes } = trafficSystem.network;
  const crossings = createNear(nodes);
  const sceneSites = shopSceneSites(shopDoors.all, freeSpot, (x, z) => crossings.some(x, z, 27, (_, dx, dz) => Math.abs(dx) < 27 && Math.abs(dz) < 27));
  coffeeCorners = createCoffeeCorners({ scene, sites: sceneSites.filter(({ kind }) => kind === 'coffee'), height: world.ground, addCollider, night: shopNightFactor() });
  const scenesNear = createNear(sceneSites), addScenes = (sites) => {
    sceneSites.push(...sites);
    sites.forEach(scenesNear.add);
  };
  const nothingOn = (x, z, r) => freeSpot(x, z, r) && !scenesNear.some(x, z, 9, (_, dx, dz) => Math.abs(dx) < 9 && Math.abs(dz) < 9);
  scaffolds = createScaffolds({
    scene, sites: scaffoldSites(cityBlocks.allBlocks, nothingOn, (x, z) => prand(Math.round(x), Math.round(z), 71)), height: world.ground, addCollider, guests: trafficSystem.guests, night: shopNightFactor()
  });
  tourists = createTourists({ scene, guests: trafficSystem.guests, player: trafficSystem.player, height: world.ground, free: nothingOn });
  addScenes(deckSites(curbs.decks));
  addScenes(hotDogSites(streetDetails.carts, freeSpot));
  addScenes(danceSites(freeSpot, shopDoors.all, (x, z) => scenesNear.within(x, z, 9)));
  shopScenes = createShopScenes({
    scene, sites: sceneSites, guests: trafficSystem.guests, player: trafficSystem.player, height: world.ground,
    doors: shopDoors, music: new StreetMusic(audioSystem), bodies: breakables.bodies,
    onKnock(thing, vx, vz) {
      const { x, y, z } = thing, speed = Math.hypot(vx, vz), at = { x, y: y + 0.4, z, ground: world.ground(x, z), vx: vx * 0.4, vz: vz * 0.4, burst: 3 };
      if (thing.plant) {
        particles.leaves(26, { ...at, spread: 0.4, up: 5, size: [0.06, 0.16], colors: [0x366e3b, 0x458248, 0x5a9150] });
        particles.chunks(16, { ...at, spread: 0.2, size: [0.03, 0.1], colors: [0xa85a34, 0x3a2b1d, 0x241c14] });
      } else particles.chunks(12, { ...at, spread: 0.3, size: [0.03, 0.1], colors: [0xf4efe2, 0x9a6a3c, 0xc9ced2] });
      if (!thing.small) controllerManager.reportCollision(controllerManager.getActiveEntity(), thing, 'object', x, y + 0.4, z, 0, 0, 0, Math.max(4, speed * 0.4));
    }
  });
  breakdowns = createBreakdowns({
    scene, cars: trafficSystem.cars, network: trafficSystem.network, guests: trafficSystem.guests, player: trafficSystem.player, height: world.ground, bodies: breakables.bodies, particles,
    onKnock: (x, y, z, speed) => controllerManager.reportCollision(controllerManager.getActiveEntity(), { x, z }, 'object', x, y, z, 0, 0, 0, speed * 0.4)
  });
  const explosions = createCarExplosions({
    scene, particles, bodies: breakables.bodies, trafficSystem, highwayTraffic, groundAt: world.ground,
    onExplode: (x, y, z) => audioSystem.explosion(x, y, z),
    onCrash: (wreck, x, y, z, speed) => {
      controllerManager.reportCollision(controllerManager.getActiveEntity(), wreck, 'object', x, y, z, 0, 0, 0, speed);
      hitSolid(speed);
    }
  });
  function hitSolid(speed) {
    if (controllerManager.activeMode === 'car' && !controllerManager.held && !over()) fatalCrash.meet(speed);
  }
  // Crashes are heard, and felt when the player is in them
  const onCollision = (event) => {
    audioSystem.onCollision(event);
    const player = controllerManager.getActiveEntity();
    if (event.kind === 'pedestrian' || (event.a !== player && event.b !== player)) return;
    shake.add(crashShake(event.speed));
    if (event.kind === 'vehicle' || (event.kind === 'building' && !event.b?.soft)) hitSolid(event.speed);
    if (event.kind === 'vehicle' && event.speed > 5 && Math.abs(player.speed) > 5) police.commit('crash');
  };
  for (const system of [controllerManager, trafficSystem]) system.setCollisionListener(onCollision);
  const flash = createFlashMessage(document.getElementById('flash-message'));
  const candyBurst = createCandyBurst(scene, document.getElementById('flash-message'));
  const sounds = createArcadeSounds(audioSystem);
  const revenge = new GangRevenge({
    dents: createCarDents(scene), particles, guests: trafficSystem.guests, groundAt: world.ground,
    onAngry: () => flash('The gang is angry!', 'gang'),
    onBlow: (x, y, z, glass) => {
      const car = controllerManager.entities.car;
      audioSystem.onCollision({ a: car, b: revenge, kind: glass ? 'object' : 'vehicle', x, y, z, nx: 0, ny: 0, nz: 0, speed: 4 + Math.random() * 3 });
      shake.add(0.12);
    },
    onEnd: () => battle.end()
  });
  const gang = createBikerGang({
    revenge,
    scene, particles, trafficSystem, explosions, bodies: breakables.bodies, groundAt: world.ground,
    onArrive: (name) => flash(name, 'gang'),
    onCrash: (rider, x, y, z, speed) => onCollision({ a: controllerManager.getActiveEntity(), b: rider, kind: 'object', x, y, z, nx: 0, ny: 0, nz: 0, speed }),
    onShot: (x, y, z) => audioSystem.explosion(x, y, z, 0.6)
  });
  audioSystem.sources.riders = gang.riders;
  const oil = createOilSlicks({
    scene, particles, riders: gang.riders, groundAt: world.ground,
    onSlip: () => {
      flash('Oil!', 'oil');
      sounds('slip');
      shake.add(0.25);
    }
  });
  const battle = createCreatureBattle({
    scene, particles, breakables, explosions, world, sounds, flash,
    edges: trafficSystem.network.edges, wrecks: trafficSystem.wrecks,
    explosionSound: (x, y, z, level) => audioSystem.explosion(x, y, z, level),
    getPlayer: () => controllerManager.getActiveEntity(),
    onHurt: (amount) => shake.add(0.45 + amount),
    onRestart: () => newRound()
  });
  const donuts = createDonuts({ scene, particles, breakables, world, explosions, battle });
  const updateNitroFlames = createNitroFlames(particles);
  const updateTruckExhaust = createTruckExhaust(particles);
  const tyreMarks = createTyreMarks({ scene, particles, groundAt: world.ground });

  // Full nitro lasts 4 s, a full load of donuts is 20
  const NITRO_TIME = 4, DONUT_LOAD = 20;
  const meters = { nitro: new Meter(12), donuts: new Meter(10) };
  const meterBars = {
    nitro: showMeter(meters.nitro, document.getElementById('nitro-meter')),
    donuts: showDonuts(meters.donuts, DONUT_LOAD, document.getElementById('donut-meter'))
  };
  const candyCannon = createCandyCannon({ scene, particles, breakables, world, explosions, battle });
  const boosts = { donuts: new Boost(20), candy: new Boost(15), helicopter: new Boost(60) };
  const showBoosts = [showBoost(boosts.helicopter, document.getElementById('helicopter-boost')), showBoost(boosts.donuts, document.getElementById('donut-boost')), showBoost(boosts.candy, document.getElementById('candy-boost'))];
  const playerCar = controllerManager.entities.car;
  const showcase = createCarShowcase({ scene, cars: playerCar.cars, current: () => playerCar.model });
  const pickups = createPickups({
    showcase,
    scene, particles, edges: trafficSystem.network.edges, groundAt: world.ground,
    onCollect: (kind) => {
      if (kind in meters) {
        meters[kind].fill();
        meterBars[kind].flash();
        flash(kind === 'nitro' ? 'Nitro' : 'Donuts', kind);
      } else if (kind === 'double') {
        meters.donuts.resize(2 * room('donuts'));
        meterBars.donuts.flash();
        flash('Double Donuts', 'donuts');
      } else if (kind === 'candy') {
        boosts.candy.start();
        flash('Mega Candy', kind);
        candyBurst.show();
      } else if (kind === 'icecream') {
        if (controllerManager.held) return;
        controllerManager.takeSpecial(kind);
        if (elMode) elMode.textContent = controllerManager.entities.car.label;
        sounds(kind);
        flash('Ice Cream Van', kind);
      } else if (kind === 'switch') {
        if (controllerManager.held || ride.active || !showcase.car) return;
        if (controllerManager.activeMode !== 'car') selectMode('car');
        controllerManager.takeCar(showcase.car);
        if (elMode) elMode.textContent = playerCar.label;
        sounds('portal');
        flash(playerCar.label, kind);
      } else if (kind === 'helicopter') {
        if (controllerManager.held || !ride.start()) return;
        boosts.helicopter.start();
        flash('Helicopter', kind);
      } else {
        const times = Number(kind.slice(1));
        boosts.donuts.start(times);
        flash(`${times}x Donuts`, kind);
      }
    }
  });

  let grace = 0; // s without attacks, after a jump
  const jumpFlash = document.getElementById('jump-flash');
  const passFlash = (strength) => jumpFlash.animate([{ opacity: strength }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
  // Through a portal or the tunnel, at the same speed
  function passTo(destination, strength = 1) {
    controllerManager.passTo(destination);
    cameraSystem.resetForTeleport();
    grace = 3;
    passFlash(strength);
  }
  const ride = createHelicopterRide({
    controllers: controllerManager, edges: trafficSystem.network.edges, world, particles, selectMode,
    shoreAt: getIslandBoundsAtZ,
    busy: () => [...trafficSystem.cars, ...trafficSystem.buses, ...trafficSystem.wrecks],
    giants: () => battle.creatures.filter((c) => c.position).map((c) => ({ ...c.position, r: 3 * c.kind.size, top: c.kind.height })),
    onChange: () => sounds('portal'),
    onJump: () => passFlash(1)
  });
  const cash = new Cash(window.localStorage);
  const cashMeter = showCash(cash, document.getElementById('cash-meter'));
  const police = createPoliceForce({
    scene, edges: trafficSystem.network.edges, traffic: trafficSystem, world, explosions, breakables, particles, audio: audioSystem, sounds, flash, cash,
    onCrash: (car, x, y, z, speed) => {
      onCollision({ a: controllerManager.getActiveEntity(), b: car, kind: 'object', x, y, z, nx: 0, ny: 0, nz: 0, speed });
      hitSolid(speed);
    },
    onRestart: () => newRound()
  });
  const parkedCars = createParkedCars({
    scene, lots: [...streetDetails.parking, ...curbs.lots], traffic: trafficSystem, world, explosions, particles,
    onCrash: (car, x, y, z, speed) => {
      onCollision({ a: controllerManager.getActiveEntity(), b: car, kind: 'object', x, y, z, nx: 0, ny: 0, nz: 0, speed });
      hitSolid(speed);
    }
  });
  const parkedBikes = createParkedBikes({
    scene, rows: curbs.rows, player: trafficSystem.player, bodies: breakables.bodies, explosions, height: world.ground, particles,
    onKnock: (bike, speed) => controllerManager.reportCollision(controllerManager.getActiveEntity(), bike, 'object', bike.x, 0.6, bike.z, 0, 0, 0, Math.max(5, speed))
  });
  const bird = createExoticBird({ scene, edges: trafficSystem.network.edges, world, buses: trafficSystem.buses, sounds });
  explosions.onPlayer((kind) => police.commit(kind === 'police' ? 'police' : 'explosion'));
  breakables.onPlayer(() => police.commit('object'));
  const fatalCrash = new FatalCrash({ car: controllerManager.entities.car, explosions, onCrash: () => shake.add(1), onEnd: () => battle.end() });
  const over = () => battle.over || police.over || fatalCrash.active || revenge.holds;
  const upgrades = new Upgrades(SHOP_ITEMS, cash, window.localStorage);
  const garages = createGarages({ scene, sites: GARAGE_SITES, groundAt: world.ground, addCollider: (collider) => controllerManager.addCollider(collider) });
  const jobs = createCityJobs({
    garages: garages.garages, pizzas: () => (upgrades.level('pizza') ? 5 : 3), fare: () => (upgrades.level('gold') ? 1.5 : 1),
    scene, controllers: controllerManager, trafficSystem, world, particles, sounds, flash, busStops,
    places: [{ icon: 'arena', x: GEO.stadium.x, z: GEO.stadium.z, name: 'Monster Arena' }],
    earn: (amount) => {
      cash.add(amount);
      cashMeter.flash();
    }
  });
  // Puts what the player bought to work
  const room = (id) => 1 + 0.25 * upgrades.level(id);
  function applyUpgrades() {
    if (meters.nitro.size !== room('nitro')) meters.nitro.resize(room('nitro'));
    if (meters.donuts.size < room('donuts')) meters.donuts.resize(room('donuts'));
    controllerManager.entities.car.slippery = upgrades.level('tyres') ? 0.5 : 1;
    battle.setArmour(1 - 0.25 * upgrades.level('body'));
    dressCars(upgrades);
  }
  applyUpgrades();
  const vehicleHorn = createVehicleHorn(audioSystem);
  function honk() {
    const { type, kind } = controllerManager.getActiveEntity(), { horn } = upgrades.worn;
    if (type === 'car') vehicleHorn.honk(kind, horn !== 'horn-car' && ((out) => sounds(horn, 1, out)));
  }
  const shop = createGarageShop({
    element: document.getElementById('shop'), items: SHOP_ITEMS, upgrades, controllers: controllerManager, garages, sounds,
    wheel: () => wheelControls.menu() ?? gamepadControls.menu(),
    onOpen(open) {
      controllerManager.resetInput();
      for (const controls of [touchControls, gamepadControls, wheelControls]) controls.setEnabled(!open);
    },
    onTake(item, does) {
      if (item.id === 'repair') battle.repair();
      if (does === 'buy') {
        sounds('cash');
        cashMeter.flash();
      }
      applyUpgrades();
      if (item.wear === 'horn') honk();
    },
    preview: (item) => dressCars(upgrades, item),
    isDamaged: () => battle.damaged
  });
  // Everything of the last round gone, somewhere else in the city
  function newRound() {
    ride.cancel();
    shop.cancel();
    meters.nitro.fill();
    meters.donuts.resize(room('donuts'));
    for (const boost of Object.values(boosts)) boost.stop();
    donuts.donuts.length = 0;
    candyCannon.clear();
    pickups.reset();
    gang.reset();
    jobs.reset();
    oil.reset();
    explosions.reset();
    fatalCrash.reset();
    parkedCars.reset();
    parkedBikes.reset();
    police.reset();
    bird.reset();
    breakables.reset();
    selectMode('car');
    if (controllerManager.entities.car.model.special) controllerManager.nextCar();
    placePlayers(roundStart.next());
    cameraSystem.resetForTeleport();
    grace = 3;
    passFlash(1);
  }
  const portals = createPortals({
    scene, particles, sites: PORTAL_SITES, groundAt: world.ground,
    onPass: (destination) => {
      passTo(destination);
      sounds('portal');
    },
    onBlocked: (open) => {
      sounds('blocked');
      if (open) flash('Nitro!', 'nitro');
    }
  });

  // Initialize static world matrices once, including the chunks and shadow proxies created above.
  // Crowd, tree and building-detail animation changes instance/pose buffers, not Object3D transforms.
  const dynamicRoots = [
    trafficSystem.group,
    highwayTraffic.group,
    scene.getObjectByName('StoreClusteredLights'),
    scene.getObjectByName('StreetClusteredLights'),
    ...Object.values(controllerManager.entities).map((entity) => entity.mesh),
    controllerManager.entities.cyclist.helmet,
    ...battle.roots,
    bird.root
  ];
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  markInit('culling');

  // 5. The city engine draws the frames
  await showLoadingStage('Setting up visual effects, map and interface...', 'ui');
  bakeSkyLight(renderer, allColliders);
  const engineView = new EngineView({ renderer, scene, camera: cameraSystem.camera, lighting: lightingSystem, container });
  engineView.places = callingPlaces({ garages: garages.garages, pizzaStores: jobs.stores.stores, portals: portals.portals });
  const blurButton = document.getElementById('btn-blur');
  const motionBlur = new MotionBlur((on) => {
    blurButton.setAttribute('aria-pressed', String(on));
    blurButton.title = `Motion blur ${on ? 'on' : 'off'} [K]`;
  });
  blurButton.addEventListener('click', () => {
    motionBlur.toggle();
    blurButton.blur();
  });
  const sunShafts = new SunShafts(), speedLines = new SpeedLines(), { grading } = engineView.engine;
  const colorGrade = new ColorGrade({ grading, bloom: engineView.engine.bloom.material });
  const renderQuality = new RenderQuality({
    grass: lawns, people: (share) => { trafficSystem.setCrowd(share); tourists?.setShare(share); },
    scene, player: controllerManager.entities.car.mesh, view: engineView, grade: colorGrade, sun: lightingSystem.sunLight, shafts: sunShafts
  });
  const quality = new QualitySettings(window.localStorage, (levels) => renderQuality.apply(levels));
  renderQuality.apply(quality.levels);
  createQualityPanel(document.getElementById('quality-popover'), quality);

  // 6. Wire UI Controls (Strictly using safe DOM APIs: textContent, classList, addEventListener)
  const modeButtons = document.querySelectorAll('[data-mode]');
  const cameraButtons = document.querySelectorAll('[data-camera]');
  const teleportButtons = document.querySelectorAll('[data-teleport]');
  const hudToggleBtn = document.getElementById('btn-toggle-hud');
  const modeSwitch = document.getElementById('mode-switch');
  touchControls.onAvailabilityChange = placeModeIndicator;

  const elFps = document.getElementById('hud-fps');
  const elMode = document.getElementById('hud-active-mode');
  const elCamera = document.getElementById('hud-active-camera');
  const cockpits = new Cockpits(controllerManager.entities.car, document.getElementById('speedometer'), shopNightFactor());
  const speedometer = createSpeedometer(document.getElementById('speedometer'), (values) => cockpits.drawn(values));
  const elAltitude = document.getElementById('hud-altitude');
  const elLocation = document.getElementById('hud-location');
  const elControlsHint = document.getElementById('hud-controls-hint');
  const padCallbacks = {
    onCycleMode: (step) => {
      const modes = ['person', 'car', 'cyclist', 'helicopter'];
      chooseMode(modes[(modes.indexOf(controllerManager.activeMode) + step + modes.length) % modes.length]);
    },
    onCycleCamera: cycleCamera,
    onToggleMap: () => mapSystem.toggleFullMap(!mapSystem.isFullMapOpen),
    onCloseMap: () => mapSystem.toggleFullMap(false),
    onWorlds: () => openWorlds(),
    // The wheel comes in through its own connection; as a gamepad its buttons would act twice
    ignorePad: (pad) => wheelConnection.status === 'ready' && /044f|thrustmaster/i.test(pad.id)
  };
  const wheelSettings = new WheelSettings();
  const wheelPanel = new WheelPanel(wheelSettings, {
    learn: (done) => wheelControls.learn(done),
    onBind: () => renderControlHints(controllerManager.activeMode)
  });
  const wheelConnection = new WheelConnection((status) => {
    wheelPanel.setStatus(status);
    renderControlHints(controllerManager.activeMode);
  });
  const wheelControls = new WheelControls(controllerManager, wheelConnection, wheelSettings, {
    onInputs: (inputs) => wheelPanel.showInputs(inputs),
    onPress: () => mapMenu.open || battle.press() || police.press() || shop.open,
    onAction: (action) => ({
      horn: honk,
      radio: () => radio.toggle(),
      car: switchCar,
      vehicle: () => padCallbacks.onCycleMode(1),
      camera: () => cycleCamera(1, 'follow'),
      recenter: () => cameraSystem.resetOrbit(),
      map: padCallbacks.onToggleMap,
      worlds: () => openWorlds()
    })[action]?.()
  });
  const gamepadControls = new GamepadControls(controllerManager, cameraSystem, padCallbacks);

  const pauseFor = (open) => {
    controllerManager.resetInput();
    for (const controls of [touchControls, gamepadControls, wheelControls]) controls.setEnabled(!open);
    audioSystem.pause(open);
  };
  const mapMenu = new MapMenu({
    input: new MenuInput(wheelConnection, wheelSettings), current: 'newyork', onChoose: goTo, onOpen: () => pauseFor(true), onClose: () => pauseFor(false)
  });
  const openWorlds = () => { if (!mapSystem.isFullMapOpen && !shop.busy) mapMenu.show(); };
  document.getElementById('btn-worlds').addEventListener('click', openWorlds);

  const radioButton = document.getElementById('btn-radio');
  const radio = new Radio((state) => {
    radioButton.dataset.state = state;
    radioButton.setAttribute('aria-pressed', String(state !== 'off'));
  });
  radioButton.addEventListener('click', () => {
    radio.toggle();
    radioButton.blur();
  });

  // Held keys: Shift for nitro, space or F for donuts
  const heldKeys = new Set();
  window.addEventListener('keydown', (e) => {
    if (!isTypingInField(e) && !e.metaKey && !e.ctrlKey && !e.altKey) heldKeys.add(e.code);
    // A button clicked before would be pressed again
    if (e.code === 'Space' && !shop.busy && document.activeElement?.closest('.hud')) document.activeElement.blur();
  });
  window.addEventListener('keyup', (e) => heldKeys.delete(e.code));
  window.addEventListener('blur', () => heldKeys.clear());
  const isHeld = (action, ...codes) => !mapSystem.isFullMapOpen && !over() && !shop.busy && (wheelControls.isHeld(action) || codes.some((code) => heldKeys.has(code)));

  // Keyboard guide for each mode: [keys, action]
  const controlHints = {
    person: [[['W', 'S'], 'Walk / Run'], [['←', '→'], 'Turn'], [['Space'], 'Jump'], [['Drag'], 'Orbit']],
    car: [[['W', 'S'], 'Gas / Reverse'], [['←', '→'], 'Steer'], [['Shift'], 'Nitro'], [['Space'], 'Donuts'], [['G'], 'Switch car'], [['V'], 'Camera'], [['B'], 'Horn'], [['R'], 'Radio'], [['M'], 'Map']],
    cyclist: [[['W', 'S'], 'Pedal / Brake'], [['Space'], 'Brake'], [['←', '→'], 'Lean & Turn'], [['Drag'], 'Orbit']],
    helicopter: [[['W', 'S'], 'Pitch'], [['←', '→'], 'Yaw'], [['E'], 'Ascend'], [['Q', 'C'], 'Descend'], [['Space'], 'Donuts']]
  };
  const wheelHints = (mode) => {
    const hint = (action, label) => [[INPUT_NAMES[wheelSettings.bindings[action]] ?? '–'], label];
    const shared = [hint('donuts', 'Donuts'), hint('radio', 'Radio'), hint('vehicle', 'Mode')];
    return {
      person: [hint('nitro', 'Jump'), ...shared],
      car: [hint('nitro', 'Nitro'), hint('car', 'Switch car'), ...shared],
      cyclist: shared,
      helicopter: [[['L', 'R'], 'Descend / Ascend'], ...shared]
    }[mode];
  };

  function renderControlHints(mode) {
    if (!elControlsHint) return;
    const items = ((wheelConnection.status === 'ready' ? wheelHints(mode) : controlHints[mode]) || []).map(([keys, action]) => {
      const item = document.createElement('span');
      item.className = 'hint';
      const caps = document.createElement('span');
      caps.className = 'hint-keys';
      for (const key of keys) {
        const kbd = document.createElement('kbd');
        kbd.textContent = key;
        caps.appendChild(kbd);
      }
      item.appendChild(caps);
      const label = document.createElement('span');
      label.className = 'hint-label';
      label.textContent = action;
      item.appendChild(label);
      return item;
    });
    elControlsHint.replaceChildren(...items);
  }

  // The taxi-yellow pill under the selected mode glides from button to button
  function placeModeIndicator() {
    const active = modeSwitch ? modeSwitch.querySelector('.mode-btn.active') : null;
    if (!active) return;
    modeSwitch.style.setProperty('--ind-x', `${active.offsetLeft}px`);
    modeSwitch.style.setProperty('--ind-w', `${active.offsetWidth}px`);
  }

  // The toolbar and the bar with modes, out of the way until D is pressed. Touch screens have no D, so there they stay.
  function showMenus(shown) {
    document.body.classList.toggle('menus-hidden', !shown);
    for (const menu of document.querySelectorAll('.hud-top-right, .mode-switch')) menu.inert = !shown;
    if (!shown) for (const popover of document.querySelectorAll('.popover:popover-open')) popover.hidePopover();
  }
  showMenus(matchMedia('(pointer: coarse)').matches);

  // The keys: shown at the start for a while, then with the info button or I
  const keysToggle = document.getElementById('keys-toggle');
  let keysTimer = 0;
  function showKeys(shown, seconds = 0) {
    clearTimeout(keysTimer);
    document.body.classList.toggle('controls-shown', shown);
    keysToggle.setAttribute('aria-expanded', shown);
    keysToggle.querySelector('use').setAttribute('href', shown ? '#i-close' : '#i-info');
    if (seconds) keysTimer = setTimeout(showKeys, seconds * 1000, false);
  }
  const toggleKeys = () => showKeys(!document.body.classList.contains('controls-shown'));
  keysToggle.addEventListener('click', toggleKeys);

  function selectMode(mode) {
    controllerManager.setMode(mode);
    touchControls.setMode(controllerManager.activeMode);
    gamepadControls.reset();
    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-mode') === mode);
    });
    document.body.dataset.mode = mode;
    placeModeIndicator();
    const ent = controllerManager.getActiveEntity();
    if (elMode) elMode.textContent = ent.label;
    renderControlHints(mode);

    // If currently on a static scenic camera, switch to 3rd-Person Chase so user sees their selected character/vehicle
    const currentCam = cameraSystem.getActivePreset();
    if (currentCam.category !== 'follow') {
      selectCamera('chase', false);
    }
  }

  // By hand; a helicopter ride first brings the vehicle back
  function chooseMode(mode) {
    if (!ride.active && !controllerManager.held && !over()) selectMode(mode);
  }

  // The next car, or back behind the wheel from another mode
  function switchCar() {
    if (ride.active || controllerManager.held || over()) return;
    if (controllerManager.activeMode !== 'car') {
      selectMode('car');
      return;
    }
    controllerManager.nextCar();
    if (elMode) elMode.textContent = controllerManager.entities.car.label;
  }

  function selectCamera(camId, snap = false) {
    cameraSystem.setCameraPreset(camId, snap);
    cameraButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-camera') === camId);
    });
    const preset = cameraSystem.getActivePreset();
    if (elCamera) elCamera.textContent = preset.name;
  }

  // Steps through CAMERA_PRESETS (V / Shift+V, and the arrows either side of the camera name)
  // The wheel's button only goes through the ones that follow the player.
  function cycleCamera(step, category = null) {
    const list = CAMERA_PRESETS.filter((p) => !category || p.category === category), n = list.length;
    const idx = list.findIndex((p) => p.id === cameraSystem.activePresetId);
    selectCamera(list[(idx + step + n) % n].id, true);
  }

  const closePopovers = setUpPopovers();

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      chooseMode(btn.getAttribute('data-mode'));
    });
  });

  cameraButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCamera(btn.getAttribute('data-camera'), true);
      closePopovers();
    });
  });

  const camPrevBtn = document.getElementById('cam-prev');
  const camNextBtn = document.getElementById('cam-next');
  if (camPrevBtn) camPrevBtn.addEventListener('click', () => cycleCamera(-1));
  if (camNextBtn) camNextBtn.addEventListener('click', () => cycleCamera(1));

  // A mouse click mustn't leave the focus on a HUD button, or Space (jump / ascend) and Enter would press it again
  document.addEventListener('click', (e) => {
    const btn = e.target instanceof Element ? e.target.closest('button') : null;
    if (btn && e.detail > 0) btn.blur();
  });

  // Where you are: the place's name over its street corner, drawn as a pair of NYC street-name signs
  const roadNames = new Set(ROADS.map((r) => r.name));
  const placeNames = new Set(NYC_LANDMARKS.map((l) => l.name));
  let locationText = '';
  function renderLocation(label) {
    if (!elLocation || label === locationText) return;
    locationText = label;
    let place = '';
    let streets = label;
    const split = label.indexOf(' · ');
    if (split >= 0) {
      place = label.slice(0, split);
      streets = label.slice(split + 3);
    } else if (placeNames.has(label) || (!label.includes(' & ') && !roadNames.has(label))) {
      place = label;
      streets = '';
    }
    const nodes = [];
    if (place) {
      const el = document.createElement('div');
      el.className = 'location-place';
      el.textContent = place;
      nodes.push(el);
    }
    if (streets) {
      const row = document.createElement('div');
      row.className = 'location-signs';
      if (streets.startsWith('near ')) {
        streets = streets.slice(5);
        const near = document.createElement('span');
        near.className = 'location-near';
        near.textContent = 'near';
        row.appendChild(near);
      }
      for (const name of streets.split(' & ')) {
        const sign = document.createElement('span');
        sign.className = 'street-sign';
        sign.textContent = name;
        row.appendChild(sign);
      }
      nodes.push(row);
    }
    elLocation.replaceChildren(...nodes);
  }

  function teleportTo(x, z, heading = Math.PI) {
    const destination = controllerManager.teleportActiveTo(x, z, heading);
    touchControls.reset();
    gamepadControls.reset();
    cameraSystem.resetForTeleport();
    selectCamera(cameraSystem.activePresetId, true);
    mapSystem.waypoint = {
      x: destination.x,
      z: destination.z,
      name: getLocationLabel(destination.x, destination.z)
    };
    return destination;
  }

  const mapSystem = new NYCMapSystem({
    controllerManager,
    cameraSystem,
    allBlocks: cityBlocks.allBlocks,
    onToggle: (open) => {
      controllerManager.resetInput();
      touchControls.setEnabled(!open);
      gamepadControls.setEnabled(!open);
      wheelControls.setEnabled(!open);
      const mapHint = document.getElementById('fullmap-hover-info');
      if (open && touchControls.available && mapHint) {
        mapHint.textContent = 'Tap to teleport · Drag to pan · Use + / − to zoom';
      }
    },
    onTeleport: teleportTo
  });

  teleportButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-teleport');
      const loc = TELEPORT_LOCATIONS[key];
      if (loc) {
        teleportTo(loc.x, loc.z, loc.heading);
      }
      closePopovers();
    });
  });

  const openMapBtn = document.getElementById('btn-open-map');
  if (openMapBtn) openMapBtn.addEventListener('click', () => mapSystem.toggleFullMap(true));

  if (hudToggleBtn) {
    hudToggleBtn.addEventListener('click', () => {
      document.body.classList.toggle('hud-minimized');
      const isMin = document.body.classList.contains('hud-minimized');
      hudToggleBtn.setAttribute('aria-pressed', String(isMin));
      hudToggleBtn.setAttribute('aria-label', isMin ? 'Show HUD' : 'Hide HUD');
      hudToggleBtn.title = isMin ? 'Show the HUD [H]' : 'Clean view: hide the HUD [H]';
      if (isMin) closePopovers();
    });
  }

  // Global keyboard shortcuts for modes (1-4), cameras (V / 5-0), and HUD (H)
  window.addEventListener('keydown', (e) => {
    if (isTypingInField(e)) return;
    switch (e.code) {
      case 'Digit1':
        chooseMode('person');
        break;
      case 'Digit2':
        chooseMode('car');
        break;
      case 'Digit3':
        chooseMode('cyclist');
        break;
      case 'Digit4':
        chooseMode('helicopter');
        break;
      case 'Digit5':
        selectCamera('chase', true);
        break;
      case 'Digit6':
        selectCamera('action', true);
        break;
      case 'Digit7':
        selectCamera('pov', true);
        break;
      case 'Digit8':
        selectCamera('fifthAve', true);
        break;
      case 'Digit9':
        selectCamera('timesSquare', true);
        break;
      case 'Digit0':
        selectCamera('chryslerGCT', true);
        break;
      case 'KeyV':
        cycleCamera(e.shiftKey ? -1 : 1);
        break;
      case 'KeyD':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !mapSystem.isFullMapOpen) showMenus(document.body.classList.contains('menus-hidden'));
        break;
      case 'KeyI':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !mapSystem.isFullMapOpen) toggleKeys();
        break;
      case 'KeyH':
        if (hudToggleBtn) hudToggleBtn.click();
        break;
      case 'KeyN':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) audioSystem.setEnabled(!audioSystem.enabled);
        break;
      case 'KeyR':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) radio.toggle();
        break;
      case 'KeyP':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) openWorlds();
        break;
      case 'KeyK':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) motionBlur.toggle();
        break;
      case 'KeyT':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) battle.summon();
        break;
      case 'KeyG':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !mapSystem.isFullMapOpen) switchCar();
        break;
      case 'KeyB':
        if (!e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !mapSystem.isFullMapOpen) honk();
        break;
    }
  });

  window.addEventListener('resize', () => {
    cameraSystem.onResize(window.innerWidth, window.innerHeight);
    engineView.resize(window.innerWidth, window.innerHeight);
    placeModeIndicator();
    if (mapSystem.isFullMapOpen) {
      mapSystem.resizeFullCanvas();
      mapSystem.renderFullMap();
    }
  });

  // Initialize the UI and chase camera around the restored player, or the default taxi on a first visit.
  selectMode(controllerManager.activeMode);
  selectCamera('chase', true);
  // the web fonts change the buttons' widths once they arrive
  if (document.fonts) document.fonts.ready.then(placeModeIndicator);
  markInit('ui');

  await showLoadingStage('Compiling the city for the engine...', 'compile', false);
  markStill(scene, cullingRoots);
  readLight?.then(({ error, shadows, bounce }) => {
    if (error) return console.warn('[light] not from the files:', error);
    if (shadows) engineView.setSunMap(shadows);
    if (bounce) engineView.setBounce(bounce);
  });
  await engineView.compile(setStageProgress);
  markInit('compile');
  await showLoadingStage('Preparing the first frame...', 'warmup');

  // 6. Animation Loop
  const FRAME_TIME = 1000 / 60, CONTROLS_TIME = 90; // s that the keys are shown at the start
  const frameKeeper = new FrameKeeper();
  let lastTime = performance.now();
  let nextFrame = lastTime;
  let wantedDonuts = false;
  let elapsed = 0;
  let frameCount = 0;
  let fpsTimer = 0;
  let nextPlayerSave = 0;
  let warmedUp = false; // see the first frame below
  // For the tools that measure and bake
  window.__inspect?.({ renderer, scene, engineView, lightingSystem, cameraSystem, controllerManager, colliders: allColliders, cullingRoots, cityBlocks, trafficSystem });

  if (elFps) elFps.textContent = '60';

  mapSystem.jobMarkers = jobs.markers;
  mapSystem.routes = new RoadRoutes(
    trafficSystem.network.edges, ROADS.filter((r) => !/Underpass|Tunnel/.test(r.name)), createBuiltUp(cityBlocks.allBlocks)
  );
  mapSystem.portalMarkers = new PortalMarkers(portals);
  mapSystem.creatureMarkers = new CreatureMarkers(battle.creatures);
  mapSystem.treatMarkers = new TreatMarkers(pickups.spots, () => controllerManager.getActiveEntity().position);
  mapSystem.policeMarkers = new PoliceMarkers(police.cars);
  renderer.setAnimationLoop((now) => {
    // At most 60 frames a second. A bit of slack keeps a 60 Hz screen from missing every other frame.
    if (now < nextFrame - 2 || frameKeeper.waits(now)) return;
    const started = performance.now();
    nextFrame = Math.max(nextFrame + FRAME_TIME, now);
    const rawDt = (now - lastTime) * 0.001;
    lastTime = now;
    const realDt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const dt = realDt * battle.updateClock(realDt) * police.updateClock(realDt) * shop.pace * (mapMenu.open ? 0.0001 : 1);
    elapsed += dt;

    // Update 3rd-person controllers, camera, signals, traffic & vehicle collisions, building LODs, and dynamic shadow focus
    gamepadControls.update(dt);
    wheelControls.update(dt);
    const drivesCar = controllerManager.activeMode === 'car';
    const nitro = controllerManager.nitro = drivesCar && !controllerManager.held && !meters.nitro.empty && isHeld('nitro', 'ShiftLeft', 'ShiftRight');
    if (nitro) meters.nitro.use(dt / NITRO_TIME);
    const { car } = controllerManager.entities;
    car.siren = nitro && car.kind === 'police';
    if (fatalCrash.active || revenge.holds) controllerManager.held = true;
    fatalCrash.measure();
    controllerManager.update(dt, elapsed, cameraSystem.initialized ? cameraSystem.currentPos : null);
    if (drivesCar) roadBumps.update(dt);
    const seated = drivesCar && cameraSystem.activePresetId === 'pov';
    cameraSystem.seat = cockpits.update(controllerManager.entities.car, seated);
    document.body.dataset.view = seated ? 'dashboard' : 'outside';
    cameraSystem.update(dt, elapsed);
    stadium.update(dt, cameraSystem.camera, drivesCar ? car : null, EVENING, audioSystem, particles);
    shake.speed = drivesCar && !controllerManager.held ? car.speed : 0;
    shake.update(dt, cameraSystem.camera);
    candyBurst.update(dt, cameraSystem.camera);
    streetDetails.signalClock.value = elapsed;
    jobs.update(dt, elapsed, drivesCar && !over() && !shop.busy, cameraSystem.camera);
    busStops.doors.flush();
    shop.update(realDt, drivesCar && !over() && !controllerManager.held && !mapSystem.isFullMapOpen, cameraSystem.camera);
    if (shop.busy) controllerManager.held = true;
    cashMeter.update(realDt);
    trafficSystem.update(
      dt,
      elapsed,
      cameraSystem.currentPos,
      controllerManager.getActiveEntity(),
      controllerManager.activeMode,
      cameraSystem.camera
    );
    highwayTraffic.update(dt, cameraSystem.camera, controllerManager.getActiveEntity(), controllerManager.activeMode);
    gang.update(dt, controllerManager.getActiveEntity(), !document.hidden && !mapSystem.isFullMapOpen && !over());
    oil.update(dt, drivesCar ? controllerManager.entities.car : null);
    breakables.update(dt, drivesCar ? controllerManager.entities.car : null, controllerManager.getActiveEntity());
    updateNitroFlames(dt, controllerManager.entities.car, nitro);
    updateTruckExhaust(dt, drivesCar ? controllerManager.entities.car : null, nitro);
    const wantsDonuts = isHeld('donuts', 'KeyF', ...(SHOOTS_WITH_SPACE.includes(controllerManager.activeMode) ? ['Space'] : []));
    if (wantsDonuts && !wantedDonuts && meters.donuts.empty) meterBars.donuts.refuse();
    wantedDonuts = wantsDonuts;
    const fired = donuts.update(dt, controllerManager.getActiveEntity(), wantsDonuts && !meters.donuts.empty, boosts.donuts.times);
    candyCannon.update(dt, controllerManager.getActiveEntity(), boosts.candy.active && !over() && !mapSystem.isFullMapOpen);
    if (fired) meters.donuts.use(1 / DONUT_LOAD);
    for (const boost of Object.values(boosts)) boost.update(dt);
    if (ride.flying && !boosts.helicopter.active) ride.land();
    for (const show of showBoosts) show();
    pickups.update(dt, elapsed, controllerManager.getActiveEntity(), cameraSystem.camera);
    for (const kind of ['nitro', 'donuts']) {
      meters[kind].update(dt);
      meterBars[kind].update();
    }
    speedometer.update(dt, controllerManager.activeMode, controllerManager.getActiveEntity());
    tyreMarks.update(dt, drivesCar ? controllerManager.entities.car : null);
    const player = controllerManager.getActiveEntity();
    portals.update(dt, player, nitro);
    const flies = controllerManager.activeMode === 'helicopter';
    const exit = !flies && throughTunnel(tunnelMouths, player.position.x, player.position.z, player.heading);
    if (exit) passTo(exit, 0.6);
    grace = mapSystem.isFullMapOpen || shop.busy ? 1.5 : Math.max(0, grace - dt);
    battle.update(dt, player, (!flies || ride.active) && !grace && !fatalCrash.active && !revenge.holds, !document.hidden && !mapSystem.isFullMapOpen && !shop.busy);
    bird.update(dt, player, !document.hidden && !mapSystem.isFullMapOpen && !shop.busy && !over());
    police.update(dt, player, cameraSystem.camera, !document.hidden && !mapSystem.isFullMapOpen && !shop.busy && !battle.over && !fatalCrash.active && !revenge.holds, !grace && !controllerManager.held);
    parkedCars.update(dt, player);
    parkedBikes.update(dt);
    fatalCrash.update(realDt);
    explosions.update(dt, controllerManager.getActiveEntity());
    particles.update(dt);
    if (!document.hidden && now >= nextPlayerSave) {
      savePlayerState();
      nextPlayerSave = now + 5000;
    }
    if (boroughs.update) boroughs.update(elapsed); // Roosevelt Island Tramway cabins
    cityBlocks.update(cameraSystem.currentPos.x, cameraSystem.currentPos.z);
    shopRooms.update(dt, cameraSystem.camera);
    if (cityBlocks.updateLights) cityBlocks.updateLights(cameraSystem.camera);
    cityBlocks.lookFrom(cameraSystem.camera.position);
    if (streetDetails.update) streetDetails.update(cameraSystem.camera);
    roadIron.update(cameraSystem.camera.position);
    ventSteam.update(cameraSystem.camera.position);
    cartSteam.update(cameraSystem.camera.position);
    renderQuality.update(cameraSystem.currentPos);
    lightingSystem.update(cameraSystem.currentPos);
    mapSystem.update();
    audioSystem.update(dt, elapsed, cameraSystem.camera);
    if (warmedUp) {
      // The warm-up frame draws every chunk
      updateSceneCulling(cameraSystem.camera.position);
      updateStreetPlants(cameraSystem.camera.position, dt);
      lawns.update(cameraSystem.camera, dt, controllerManager.getActiveEntity());
    cityGrid.curbStones.update(cameraSystem.camera.position);
      hideParked(controllerManager, cameraSystem.camera.position);
    }
    // Traffic collisions can move the player after controller updates; finalize moving hierarchies here.
    for (const root of dynamicRoots) root.updateMatrixWorld();

    motionBlur.update(dt, cameraSystem.camera, drivesCar && !controllerManager.held && !mapSystem.isFullMapOpen ? controllerManager.entities.car : null, nitro);
    if (drivesCar) vehicleHorn.prepare(controllerManager.entities.car.kind);
    sunShafts.update(cameraSystem.camera, lightingSystem.sunLight);
    speedLines.update(dt, nitro && !document.hidden);

    showMotion(grading, motionBlur, sunShafts, speedLines, cameraSystem.seat ? cameraSystem.camera : null);
    engineView.render();
    frameKeeper.frame(now, rawDt * 1000, performance.now() - started);
    if (!warmedUp) {
      warmedUp = true;
      controllerManager.showCar();
      markInit('firstFrame');
      // The loading screen stays up until the GPU has got through the first frame (and the pipelines its warm-up
      // compiled), i.e. until the city is actually on screen
      const device = renderer.backend.device;
      beginLoadingStage('Waiting for graphics to finish the first frame...', 'gpu');
      Promise.resolve(device && device.queue.onSubmittedWorkDone()).catch(() => {}).then(() => {
        markInit('gpu');
        console.log(`[init] ${initTimings.join(', ')}`);
        initTimings = null;
        setLoadingProgress(1);
        if (loadingOverlay) loadingOverlay.classList.add('hidden');
        showKeys(true, CONTROLS_TIME);
        audioSystem.ready = true;
      });
    }

    // Telemetry uses wall time, not the clamped simulation step, so slow frames and high-refresh displays report
    // their actual frame rate (updates DOM every 250ms).
    frameCount++;
    fpsTimer += Math.max(0, rawDt);
    if (fpsTimer >= 0.25) {
      const currentFps = Math.round(frameCount / fpsTimer);
      frameCount = 0;
      fpsTimer = 0;

      const activeEnt = controllerManager.getActiveEntity();
      const mode = controllerManager.activeMode;
      const altitude = Math.max(0, Math.round(activeEnt.position.y));

      if (elFps) {
        elFps.textContent = String(currentFps);
        elFps.className = currentFps >= 50 ? 'fps-ok' : currentFps >= 30 ? 'fps-warn' : 'fps-bad';
      }
      if (elAltitude) elAltitude.textContent = altitude.toLocaleString('en-US');
      // The street corner of the player on the follow cameras, of the camera itself on the scenic ones
      const where = cameraSystem.getActivePreset().category === 'follow' ? activeEnt.position : cameraSystem.currentPos;
      renderLocation(getLocationLabel(where.x, where.z));
    }
  });
}

initApp();
