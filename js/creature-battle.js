import { showMeter } from './ability-meters.js';
import { ArrivalTimer, PAUSE } from './arrival-timer.js';
import { createCreatureMeters } from './creature-meters.js';
import { CREATURES } from './creatures.js';
import { CreaturePicker } from './creature-picker.js';
import { createFluffMissiles } from './fluff-missiles.js';
import { GameOver } from './game-over.js';
import { createGiantCreature } from './giant-creature.js';
import { PlayerDamage } from './player-damage.js';
import { StarScore, showStars } from './star-score.js';

const STOMP_REACH = 2.6, STOMP_DAMAGE = 0.2;

// The creatures against the player: missiles, damage, stars and game over
function createCreatureBattle({ scene, edges, wrecks, particles, breakables, explosions, world, sounds, explosionSound, flash, getPlayer, onHurt, onRestart }) {
  const byId = (id) => document.getElementById(id);
  const damage = new PlayerDamage();
  const damageBar = showMeter(damage, byId('damage-meter'));
  const score = new StarScore(window.localStorage);
  const starBar = showStars(score, byId('star-meter'));
  const vignette = byId('damage-flash');
  const arrival = new ArrivalTimer();
  let hostile = false, armour = 1;

  const gameOver = new GameOver(byId('game-over'), () => {
    damage.reset();
    score.reset();
    starBar.update();
    missiles.clear();
    for (const creature of creatures) creature.leapAway();
    arrival.reset();
    onRestart();
    sounds('restart');
  });

  function hurt(amount) {
    if (!hostile || gameOver.active) return;
    const player = getPlayer();
    const { x, y, z } = player.position;
    const lost = damage.hit(amount * armour);
    sounds('hit');
    onHurt(amount);
    damageBar.flash();
    vignette.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-out' });
    if (player.type === 'car') {
      player.heaveVel += 1.6;
      player.rollVel += (Math.random() < 0.5 ? -1 : 1) * 1.1;
    }
    if (!lost) return;
    particles.flames(70, { x, y: y + 0.9, z, spread: 1.4, burst: 7, vy: 3, size: [1.4, 3.2], grow: 1.2, alpha: 0.7, drag: 2.2, life: [0.4, 1], color: 0xffa640, end: 0xd42000 });
    particles.dust(24, { x, y: y + 1.6, z, spread: 1.4, burst: 3.5, vy: 3, size: [1.4, 2.8], alpha: 0.6, drag: 1.4, life: [1.6, 3.4], color: 0x1b1918, end: 0x3a3735 });
    particles.sparks(90, { x, y: y + 1, z, ground: y, burst: 12, up: 9 });
    explosionSound(x, y + 1, z);
    end();
  }

  function end() {
    if (gameOver.active) return;
    sounds('gameOver');
    gameOver.show(score);
  }

  const missiles = createFluffMissiles({
    scene, particles, world,
    onHit: (missile) => hurt(missile.damage),
    onLaunch: () => sounds('launch')
  });
  const creatures = CREATURES.map((kind) => createGiantCreature(kind, {
    scene, edges, wrecks, particles, breakables, explosions, missiles, groundAt: world.ground,
    onStep: (x, y, z, size, distance) => {
      explosionSound(x, y, z, 0.3 * size);
      if (getPlayer().type !== 'helicopter' && distance < STOMP_REACH * size + 1) hurt(STOMP_DAMAGE);
    },
    onBurst: ({ stars }, x, y, z) => {
      arrival.reset(PAUSE);
      explosionSound(x, y, z);
      sounds('stars');
      const levelUp = score.add(stars);
      starBar.update();
      starBar.flash();
      flash(levelUp ? `Level ${score.level}` : `+${stars} ★`, 'stars');
    }
  }));
  const picker = new CreaturePicker(creatures);
  const updateMeters = createCreatureMeters(byId('creature-meters'), creatures);
  starBar.update();

  // Brings the next creature out without waiting
  function summon() {
    if (gameOver.active) return;
    arrival.skip();
    picker.call();
  }

  return {
    creatures, summon, end,
    roots: creatures.map(({ root }) => root),
    get over() { return gameOver.active; },
    get damaged() { return damage.level > 0.01; },
    repair: () => damage.reset(),
    // The part of each hit that gets through
    setArmour(part) { armour = part; },
    press: () => gameOver.press(),
    // Real time in, speed of the city out
    updateClock: (dt) => gameOver.update(dt),
    targets: () => creatures.map((creature) => creature.target).filter(Boolean),
    hitWithBall: (x, y, z, r, power) => missiles.hitWithBall(x, y, z, r) || creatures.some((creature) => creature.hitWithBall(x, y, z, r, power)),
    // playing: whether this counts as time played
    update(dt, player, canFight, playing) {
      hostile = canFight && !gameOver.active;
      if (playing && !gameOver.active && arrival.update(dt)) summon();
      for (const creature of creatures) creature.update(dt, player, hostile, arrival.done && picker.mayCome(creature));
      picker.update(playing ? dt : 0);
      missiles.update(dt, player);
      if (!gameOver.active) damage.update(dt);
      damageBar.update();
      updateMeters();
    }
  };
}

export { createCreatureBattle };
