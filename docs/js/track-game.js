import * as THREE from 'three/webgpu';
import { float } from 'three/tsl';
import { Meter, showMeter } from './ability-meters.js';
import { createArcadeSounds } from './arcade-sounds.js';
import { CityAudioSystem } from './audio-system.js';
import { CameraShake, crashShake } from './camera-shake.js';
import { CAMERA_PRESETS, CameraSystem } from './cameras.js';
import { Cockpits } from './cockpits.js';
import { createDebrisParticles } from './debris-particles.js';
import { EngineView } from './engine-view.js';
import { GamepadControls } from './gamepad-controls.js';
import { LoadingScreen } from './loading-screen.js';
import { MapMenu } from './map-menu.js';
import { goTo } from './maps.js';
import { MenuInput } from './menu-input.js';
import { MotionBlur } from './motion-blur.js';
import { createNitroFlames } from './nitro-flames.js';
import { ColorGrade, showMotion } from './post-processing.js';
import { QualitySettings } from './quality-settings.js';
import { RenderQuality } from './render-quality.js';
import { FrameKeeper } from './frame-keeper.js';
import { SpeedLines } from './speed-lines.js';
import { createSpeedometer } from './speedometer.js';
import { SunShafts } from './sun-shafts.js';
import { TouchControls } from './touch-controls.js';
import { applyCorners, readTrackLight } from './track-baked-light.js';
import { TrackControllers } from './track-controllers.js';
import { createTrackDust } from './track-dust.js';
import { TrackHud } from './track-hud.js';
import { Laps, readBest, saveBest } from './track-laps.js';
import { GROUND_LIGHT } from './track-light-files.js';
import { TrackLighting } from './track-lighting.js';
import { LooseThings } from './track-loose.js';
import { TrackMenus } from './track-menus.js';
import { StartLights } from './track-start-lights.js';
import { TRACK_SUN_MAP } from './track-sun-map.js';
import { buildTrackWorld } from './track-world.js';
import { createTruckExhaust } from './truck-exhaust.js';
import { createTyreMarks } from './tyre-marks.js';
import { createVehicleHorn } from './vehicle-horns.js';
import { WheelConnection } from './wheel-connection.js';
import { WheelControls } from './wheel-controls.js';
import { WheelSettings } from './wheel-settings.js';

const STAGES = { data: 700, renderer: 200, world: 6000, cars: 1200, light: 900, compile: 2500, frame: 900 };
const FRAME_TIME = 1000 / 60, NITRO_TIME = 4;
const HEAT = 0.00075; // screens that hot air bends the light at most
const NO_TRAFFIC = { trafficSystem: { cars: [], buses: [], peds: [], setCollisionListener() {} }, highwayTraffic: { cars: [] }, streetDetails: { audioSignals: [] } };
const _ahead = new THREE.Vector3();

const baking = new URLSearchParams(location.search).has('bake');

function savedCar() {
  try { return JSON.parse(localStorage.getItem('nyc-player-state'))?.car; } catch { return null; }
}
function saveCar(car) {
  try { localStorage.setItem('nyc-player-state', JSON.stringify({ version: 1, car })); } catch { /* Storage is optional. */ }
}

async function startTrack() {
  const screen = new LoadingScreen(STAGES), container = document.getElementById('canvas-container');
  await screen.stage('data', 'Loading...');
  const light = baking ? Promise.resolve({}) : readTrackLight();
  await screen.stage('renderer', 'Initializing graphics...');
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  await renderer.init();
  if (!renderer.backend.isWebGPUBackend) {
    renderer.dispose();
    screen.fail('Blauwe Bliksem Race Game needs WebGPU, which this browser does not have. Try a recent Chrome, Edge or Safari.');
    return;
  }

  await screen.stage('world', 'Building the desert...');
  const scene = new THREE.Scene(), lighting = new TrackLighting(scene), world = buildTrackWorld(scene), { ground } = world, { path } = ground;

  await screen.stage('cars', 'Preparing the cars...');
  const controllers = new TrackControllers(scene, ground, world.colliders), { car } = controllers.entities;
  const saved = car.cars.find(({ kind, special }) => kind === savedCar() && !special);
  if (saved) controllers.setCar(saved);
  const cameraSystem = new CameraSystem(container, controllers), { camera } = cameraSystem, touchControls = new TouchControls(controllers);
  const particles = createDebrisParticles(scene), shake = new CameraShake();
  const tyreMarks = createTyreMarks({ scene, particles, groundAt: (x, z) => ground.height(x, z) });
  const updateDust = createTrackDust(particles, ground), updateNitroFlames = createNitroFlames(particles), updateTruckExhaust = createTruckExhaust(particles);
  const line = path.at(0), startLights = new StartLights(scene, { x: line.x - 0.14, y: line.y + 5.52, z: line.z - 0.2, turn: line.heading });

  let menus = null;
  const audio = new CityAudioSystem({ controllerManager: controllers, ...NO_TRAFFIC }, { onStateChange: () => menus?.showSound() });
  const sounds = createArcadeSounds(audio), vehicleHorn = createVehicleHorn(audio);
  window.addEventListener('pagehide', (event) => {
    saveCar(car.kind);
    if (!event.persisted) audio.dispose();
  });
  controllers.setCollisionListener((event) => {
    audio.onCollision(event);
    if (event.speed > 3) shake.add(crashShake(event.speed));
    if (event.speed > 4) particles.sparks(Math.min(30, event.speed * 1.5), { x: event.x, y: event.y, z: event.z, ground: car.position.y, burst: 4, up: 3 });
  });
  const loose = new LooseThings({
    scene, ground, material: world.materials.build, particles,
    onHit: ({ x, y, z }, speed) => controllers.reportCollision(car, { x, z }, 'object', x, y + 0.3, z, 0, 0, 0, Math.max(3, speed * 0.3))
  });

  await screen.stage('light', 'Reading the light...');
  const { corners, ground: groundTexels, shadows } = await light;
  if (!baking) {
    if (!applyCorners(world.still, corners)) console.warn('[light] the corners do not fit this world');
    if (groundTexels?.length === GROUND_LIGHT.width * GROUND_LIGHT.height * 4) world.groundLight.set(groundTexels, GROUND_LIGHT.width, GROUND_LIGHT.height);
  }
  scene.updateMatrixWorld(true);
  scene.matrixWorldAutoUpdate = false;
  const engineView = new EngineView({ renderer, scene, camera, lighting, container }), { engine } = engineView, { grading } = engine;
  if (shadows) {
    engineView.setSunMap(shadows, TRACK_SUN_MAP);
    world.still.traverse((o) => { o.castShadow = false; });
  } else lighting.sunLight.shadow.cover();

  const motionBlur = new MotionBlur((on) => menus?.showBlur(on)), sunShafts = new SunShafts(), speedLines = new SpeedLines();
  const grade = new ColorGrade({ grading, bloom: engine.bloom.material }, ground.map.light.look);
  const renderQuality = new RenderQuality({ grass: world.grass, scene, player: car.mesh, view: engineView, grade, sun: lighting.sunLight, shafts: sunShafts });
  const quality = new QualitySettings(window.localStorage, applyQuality);
  function applyQuality(levels) {
    renderQuality.apply(levels);
    engine.ao.enabled = false; // The shade in corners is baked
  }
  applyQuality(quality.levels);

  const cockpits = new Cockpits(car, document.getElementById('speedometer'), float(0)), speedometer = createSpeedometer(document.getElementById('speedometer'), (values) => cockpits.drawn(values));
  const nitroMeter = new Meter(12), nitroBar = showMeter(nitroMeter, document.getElementById('nitro-meter'));
  const hud = new TrackHud(path);
  const laps = new Laps(path.length, {
    best: readBest(window.localStorage),
    onCount(n) {
      hud.showCount(n);
      startLights.show(n);
      sounds(n ? 'tick' : 'restart', n ? 2 : 1);
    },
    onSector: ({ delta }) => hud.showDelta(delta),
    onLap({ best, delta }) {
      hud.showDelta(delta);
      sounds(best ? 'stars' : 'cash');
      if (best) saveBest(window.localStorage, laps.best);
    }
  });

  function toGrid() {
    const { back, side } = ground.map.grid, p = path.at(-back);
    controllers.place({ x: p.x + p.tz * side, z: p.z - p.tx * side, heading: p.heading });
    nitroMeter.fill();
    laps.restart(back);
    startLights.show(null);
    cameraSystem.resetForTeleport();
  }
  // Back on the road where the car left it
  function reset() {
    if (!laps.running) return;
    const p = path.at(laps.s ?? 0), off = world.line[Math.floor(p.s / path.step) % path.count] * 0.5;
    controllers.place({ x: p.x + p.tz * off, z: p.z - p.tx * off, heading: p.heading });
    laps.placed(p.s);
    cameraSystem.resetForTeleport();
  }

  const settings = new WheelSettings();
  const connection = new WheelConnection((status) => menus?.showWheel(status));
  const wheelControls = new WheelControls(controllers, connection, settings, {
    onInputs: (inputs) => menus?.showInputs(inputs),
    onPress: () => mapMenu.open,
    onAction: (action) => ({ horn: honk, radio: () => menus.radio.toggle(), car: nextCar, camera: () => cycleCamera(1), recenter: () => cameraSystem.resetOrbit(), donuts: reset, map: () => mapMenu.show(), worlds: () => mapMenu.show() })[action]?.()
  });
  const padCallbacks = {
    onCycleMode: nextCar, onCycleCamera: cycleCamera, onToggleMap: () => mapMenu.show(), onWorlds: () => mapMenu.show(),
    ignorePad: (pad) => connection.status === 'ready' && /044f|thrustmaster/i.test(pad.id)
  };
  const gamepadControls = new GamepadControls(controllers, cameraSystem, padCallbacks), controls = [touchControls, gamepadControls, wheelControls];
  const pauseFor = (open) => {
    controllers.resetInput();
    for (const one of controls) one.setEnabled(!open);
    audio.pause(open);
  };
  const mapMenu = new MapMenu({
    input: new MenuInput(connection, settings), current: 'circuit', extra: [['Restart', toGrid]],
    onChoose: goTo, onOpen: () => pauseFor(true), onClose: () => pauseFor(false)
  });

  function nextCar() {
    controllers.nextCar();
    saveCar(car.kind);
    menus.showCar(car.label);
  }
  function honk() { vehicleHorn.honk(car.kind); }
  function selectCamera(id, snap = false) {
    cameraSystem.setCameraPreset(id, snap);
    menus.showCamera(cameraSystem.getActivePreset());
  }
  function cycleCamera(step) {
    const list = CAMERA_PRESETS.filter(({ category }) => category === 'follow'), now = list.findIndex(({ id }) => id === cameraSystem.activePresetId);
    selectCamera(list[(now + step + list.length) % list.length].id, true);
  }
  menus = new TrackMenus({
    audio, motionBlur, quality, settings, wheelControls, connection,
    onWorlds: () => mapMenu.show(), onReset: reset, onCar: nextCar, onCamera: selectCamera, onCycleCamera: cycleCamera, onHorn: honk
  });
  if (navigator.userAgent.includes('Electron')) audio.setEnabled(true);
  window.addEventListener('resize', () => {
    cameraSystem.onResize(window.innerWidth, window.innerHeight);
    engineView.resize(window.innerWidth, window.innerHeight);
  });
  touchControls.setMode('car');
  document.body.dataset.mode = 'car';
  menus.showCar(car.label);
  toGrid();
  selectCamera('chase', true);

  await screen.stage('compile', 'Compiling for the engine...');
  await engineView.compile((share) => screen.within(share));
  await screen.stage('frame', 'Preparing the first frame...');
  window.__inspect?.({ renderer, scene, engineView, lightingSystem: lighting, cameraSystem, controllerManager: controllers, colliders: world.colliders, world, laps, reset, toGrid, mapMenu });

  const moving = [car.mesh, startLights.group, ...world.rotors];
  const frameKeeper = new FrameKeeper();
  let last = performance.now(), next = last, elapsed = 0, first = true, ready = false, lost = 0;
  renderer.setAnimationLoop((now) => {
    if (now < next - 2 || frameKeeper.waits(now)) return;
    const started = performance.now(), gap = now - last;
    next = Math.max(next + FRAME_TIME, now);
    const wall = Math.min(Math.max((now - last) / 1000, 0.001), 0.05), paused = mapMenu.open || !ready, dt = paused ? 1e-6 : wall;
    menus.countFrame((now - last) / 1000);
    last = now;
    elapsed += dt;
    gamepadControls.update(dt);
    wheelControls.update(dt);
    const nitro = controllers.nitro = laps.running && !paused && !nitroMeter.empty && (wheelControls.isHeld('nitro') || menus.isHeld('ShiftLeft', 'ShiftRight'));
    if (nitro) nitroMeter.use(dt / NITRO_TIME);
    car.siren = nitro && car.kind === 'police';
    controllers.held = !laps.running;
    controllers.update(dt);
    const { near, surface } = controllers;
    if (!paused) laps.update(dt, near?.s ?? null, near ? (Math.sin(car.heading) * near.tx + Math.cos(car.heading) * near.tz) * car.speed : 0);
    // Got past the barriers after all
    const outside = !near || Math.abs(near.off) > ground.value(ground.side(near.off).fence, near) + 4;
    lost = outside ? lost + dt : 0;
    if (lost > 1.2) { lost = 0; reset(); }

    const seated = cameraSystem.activePresetId === 'pov';
    cameraSystem.seat = cockpits.update(car, seated);
    document.body.dataset.view = seated ? 'dashboard' : 'outside';
    cameraSystem.update(dt, elapsed);
    // Hills never come between
    const floor = ground.height(camera.position.x, camera.position.z) + 0.45;
    if (!seated && camera.position.y < floor) camera.position.y = floor;
    if (surface !== 'road' && Math.abs(car.speed) > 6 && !paused) shake.add(dt * (surface === 'kerb' ? 1.1 : 0.8) * Math.min(1, Math.abs(car.speed) / 35));
    shake.speed = laps.running ? car.speed : 0;
    shake.update(dt, camera);
    loose.update(dt, car);
    updateNitroFlames(dt, car, nitro);
    updateTruckExhaust(dt, car, nitro);
    updateDust(dt, car, nitro);
    nitroMeter.update(dt);
    nitroBar.update();
    speedometer.update(dt, 'car', car);
    tyreMarks.update(dt, surface === 'road' || surface === 'kerb' ? car : null);
    particles.update(dt);
    for (const wheel of world.rotors) wheel.rotation.z += wheel.userData.pace * dt;
    world.grass.update(camera.position);
    renderQuality.update(cameraSystem.currentPos);
    lighting.update(car);
    audio.update(dt, elapsed, camera);
    hud.update(laps, car);
    for (const root of moving) root.updateMatrixWorld();

    motionBlur.update(dt, camera, paused ? null : car, nitro);
    vehicleHorn.prepare(car.kind);
    sunShafts.update(camera, lighting.sunLight);
    speedLines.update(dt, nitro && !document.hidden);
    showMotion(grading, motionBlur, sunShafts, speedLines, cameraSystem.seat ? camera : null);
    camera.updateMatrixWorld();
    camera.getWorldDirection(_ahead);
    const tilt = Math.asin(Math.max(-1, Math.min(1, _ahead.y)));
    grading.setUniform('heat', [HEAT, 0.5 + Math.tan(tilt) / Math.tan(camera.fov * Math.PI / 360) / 2, 0, 0]);
    engineView.render();
    frameKeeper.frame(now, gap, performance.now() - started);
    if (!first) return;
    first = false;
    controllers.showCar();
    Promise.resolve(renderer.backend.device.queue.onSubmittedWorkDone()).catch(() => {}).then(() => {
      screen.hide();
      menus.showKeys(true, 14);
      ready = audio.ready = true;
    });
  });
}

startTrack().catch((error) => {
  console.error(error);
  document.getElementById('loading-status').textContent = 'Something went wrong while loading. Reload the page to try again.';
});
