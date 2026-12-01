// VOID SALVAGE — main.js
// The composer: creates every system, owns the fixed-step 60 Hz loop and
// the screen state machine, and calls each system in the same order every
// tick. Holds no tuning numbers and no gameplay rules of its own.
import * as THREE from 'three';
import { createConfig } from './config.js';
import { createRng } from './rng.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createWorld } from './world.js';
import { createPhysics } from './physics.js';
import { createMissions } from './missions.js';
import { createScoring } from './scoring.js';
import { createHud } from './hud.js';
import { createScreens } from './screens.js';
import { createEchoes } from './echo.js';

const config = createConfig();
const rng = createRng(config.SEED);
const canvasHost = document.getElementById('game');
const input = createInput(canvasHost);
const audio = createAudio();
const world = createWorld(config, rng);
canvasHost.appendChild(world.renderer.domElement);
const particles = createParticles(world.scene, 900);
const echoes = createEchoes(world.scene, config);
const scoring = createScoring(config);
const missions = createMissions(config);
const physics = createPhysics(config, world, rng, scoring, missions, particles, audio, echoes);
const hud = createHud(config);
const screens = createScreens(config);

let lives = config.LIVES;
let screen = 'title';
let shotMode = null;   // 'cover' | 'play' | 'boss' | 'over'
let shotT = 2;

const params = new URLSearchParams(location.search);
if (params.get('shot')) {
  shotMode = params.get('shot');
  shotT = parseFloat(params.get('t') || '2');
}

function setScreen(name) {
  screen = name;
  screens.show(name);
  if (name === 'briefing') screens.fillBriefing(scoring, physics, missions);
  if (name === 'shop') screens.fillShop(scoring, physics);
  if (name === 'over') screens.fillOver(scoring, physics, missions, lives);
  if (name === 'title') {
    document.getElementById('title-best').textContent =
      'BEST SCORE: ' + screens.getBest() + '  ·  TOP 50 SHARE $100';
  }
}

function startRun() {
  scoring.reset();
  missions.reset();
  physics.reset();
  lives = config.LIVES;
  echoes.clear();
  setScreen('briefing');
}

function launchWave(n) {
  physics.spawnWave(n);
  setScreen('play');
  audio.startEngine();
}

function loseLife() {
  lives--;
  if (lives <= 0) {
    audio.stopEngine();
    audio.gameOver();
    screens.setBest(scoring.state.score);
    setScreen('over');
  } else {
    missions.setRadio('RAE: Kestrel-9 is down — but look: your echo is still flying. That life is not wasted.');
    physics.respawn();
  }
}

function step(dt) {
  if (screen !== 'play') return;
  // Pause / mute are edge-triggered.
  if (input.pressed('p') || input.pressed('escape')) { setScreen('pause'); return; }
  if (input.pressed('m')) audio.toggleMute();
  physics.step(dt, input);
  particles.step(dt);
  hud.update(scoring, physics, missions, echoes, lives);
  audio.setThrottle(physics.ship.thrust || 0);
  if (!physics.ship.alive) loseLife();
  else if (physics.waveCleared()) setScreen('shop');
  // Pose the ship mesh from sim state.
  const sh = physics.ship;
  world.ship.position.set(sh.x, 0.6, sh.z);
  world.ship.rotation.y = sh.angle;
  const flame = world.ship.getObjectByName('flame');
  if (flame) {
    flame.visible = sh.thrust > 0.05;
    flame.scale.setScalar(0.7 + sh.thrust * 0.6 + Math.sin(physics.state.time * 31) * 0.12);
  }
  world.ship.visible = sh.alive && !(sh.invuln > 0 && Math.floor(physics.state.time * 10) % 2 === 0);
  world.poseCamera(sh.x, sh.z, sh.angle, dt, false);
}

function render() {
  world.render();
}

// ---- Deterministic shot staging -------------------------------------------
function stageShot(kind, t) {
  // Build a fixed, rich mid-game state without any user input.
  scoring.reset();
  missions.reset();
  physics.reset();
  lives = 2;
  const st = physics.state;
  if (kind === 'over') {
    scoring.state.score = 24860;
    scoring.state.kills = 47;
    scoring.state.pods = 11;
    scoring.state.bossKills = 1;
    scoring.state.bestCombo = 6;
    scoring.state.shotsFired = 412;
    scoring.state.shotsHit = 301;
    scoring.state.credits = 84;
    missions.bump('rocks', 12);
    missions.bump('salvage', 8);
    missions.bump('combo', 4);
    missions.bump('boss', 1);
    st.wave = 6;
    setScreen('over');
    world.ship.visible = false;
    world.poseCamera(0, 8, 0, 1 / 60, true);
    return;
  }
  // Play / cover / boss: a live mid-game frame.
  const wave = kind === 'boss' ? 5 : kind === 'cover' ? 3 : 2;
  scoring.state.score = kind === 'cover' ? 12480 : kind === 'boss' ? 18320 : 6420;
  scoring.state.credits = kind === 'cover' ? 96 : 42;
  scoring.state.combo = kind === 'cover' ? 4 : 2;
  scoring.state.comboTimer = 3;
  scoring.state.bestCombo = kind === 'cover' ? 6 : 3;
  scoring.state.kills = kind === 'cover' ? 31 : 14;
  scoring.state.pods = kind === 'cover' ? 7 : 3;
  physics.spawnWave(wave);
  // Stage asteroids around the ship at fixed seeded positions.
  const stageRng = createRng(9000 + wave);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const r = stageRng.range(7, 20);
    const kindR = i % 3 === 0 ? 'big' : i % 3 === 1 ? 'med' : 'small';
    physics.spawnRock(kindR, Math.cos(a) * r, Math.sin(a) * r - 4,
      Math.cos(a + 1.5) * 2, Math.sin(a + 1.5) * 2);
  }
  for (let i = 0; i < 4; i++) {
    physics.spawnPod(stageRng.range(-10, 10), stageRng.range(-14, 2));
  }
  // Cover shot: one echo wingman already flying (the wow, visible).
  if (kind === 'cover') {
    missions.bump('rocks', 12);
    missions.bump('salvage', 7);
    missions.bump('combo', 4);
    physics.ship.x = -2; physics.ship.z = 6;
    echoes.startRecording();
    for (let i = 0; i < 30; i++) {
      echoes.record(0.1, { x: -2 + Math.sin(i * 0.3) * 6, z: 6 - i * 0.5, angle: -i * 0.05, firedThisTick: i % 4 === 0 });
    }
    echoes.commitLife();
    echoes.startRecording();
    missions.setRadio('RAE: Belt stability at 41%. Your echo is still flying, Kestrel — the dead don\'t stop shooting here.');
  }
  // Boss shot: boss front and centre, rocks cleared for the duel.
  if (kind === 'boss') {
    for (const r of world.rocks) { r.active = false; r.mesh.visible = false; }
    st.rocksLeft = 0;
    st.spawnQueue = 0;
    world.boss.hp = Math.floor(world.boss.maxHp * 0.62);
    // Pre-wind the boss drift so it ends near the centre of the frame
    // after the staged sim steps (angle advances 0.35 rad per second).
    world.boss.angle = -t * 0.35;
    physics.ship.x = 0; physics.ship.z = 10;
  }
  setScreen('play');
  // Step the sim forward so particles, pods and rocks are mid-motion.
  const steps = Math.round(t * 60);
  for (let i = 0; i < steps; i++) {
    physics.step(config.DT, input);
    particles.step(config.DT);
    echoes.step(config.DT, () => {});
  }
  hud.update(scoring, physics, missions, echoes, lives);
  const sh = physics.ship;
  world.ship.position.set(sh.x, 0.6, sh.z);
  world.ship.rotation.y = sh.angle;
  world.ship.visible = true;
  world.poseCamera(sh.x, sh.z, sh.angle, 1 / 60, true);
  render();
}

// ---- Live loop ------------------------------------------------------------
const DT = config.DT;
let acc = 0;
let last = performance.now();
function frame(now) {
  acc += Math.min((now - last) / 1000, 0.25);
  last = now;
  let steps = 0;
  while (acc >= DT && steps < 5) { step(DT); acc -= DT; steps++; }
  if (steps === 5) acc = 0;
  input.poll();
  if (screen === 'play') render();
  requestAnimationFrame(frame);
}

// ---- Keyboard screen flow ---------------------------------------------------
function onKey(e) {
  audio.unlock();
  const k = e.key.toLowerCase();
  if (k === 'm' && (screen === 'play' || screen === 'pause')) audio.toggleMute();
  if (screen === 'title' && (k === 'enter' || k === ' ')) { audio.uiClick(); startRun(); }
  else if (screen === 'howto' && k === 'enter') { audio.uiClick(); setScreen('briefing'); }
  else if (screen === 'briefing' && k === 'enter') { audio.uiClick(); launchWave(1); }
  else if (screen === 'pause' && k === 'enter') { audio.uiClick(); setScreen('play'); }
  else if (screen === 'pause' && k === 'escape') { audio.uiClick(); audio.stopEngine(); setScreen('title'); }
  else if (screen === 'pause' && k === 'r') { audio.uiClick(); startRun(); }
  else if (screen === 'shop' && k === 'enter') { audio.uiClick(); launchWave(physics.state.wave + 1); }
  else if (screen === 'shop' && ['1', '2', '3', '4', '5', '6'].includes(k)) {
    const u = config.UPGRADES[Number(k) - 1];
    if (u && physics.applyUpgrade(u.id)) screens.fillShop(scoring, physics);
  } else if (screen === 'over' && k === 'enter') { audio.uiClick(); startRun(); }
  else if (screen === 'over' && k === 'escape') { audio.uiClick(); setScreen('title'); }
}
window.addEventListener('keydown', onKey);

// Shop items are clickable with the mouse too.
document.getElementById('shop-items').addEventListener('click', (e) => {
  const item = e.target.closest('.shop-item');
  if (!item || screen !== 'shop') return;
  audio.unlock();
  if (physics.applyUpgrade(item.dataset.upgrade)) {
    audio.uiClick();
    screens.fillShop(scoring, physics);
  }
});
document.getElementById('btn-shop-next').addEventListener('click', () => {
  if (screen !== 'shop') return;
  audio.unlock(); audio.uiClick();
  launchWave(physics.state.wave + 1);
});

// Title screen buttons (mouse path to the same flow).
document.getElementById('btn-start').addEventListener('click', () => { audio.unlock(); audio.uiClick(); startRun(); });
document.getElementById('btn-howto').addEventListener('click', () => { audio.unlock(); audio.uiClick(); setScreen('howto'); });
document.getElementById('btn-howto-back').addEventListener('click', () => { audio.unlock(); audio.uiClick(); setScreen('title'); });
document.getElementById('btn-brief-launch').addEventListener('click', () => { audio.unlock(); audio.uiClick(); launchWave(1); });
document.getElementById('btn-pause-resume').addEventListener('click', () => { audio.unlock(); audio.uiClick(); setScreen('play'); });
document.getElementById('btn-pause-restart').addEventListener('click', () => { audio.unlock(); audio.uiClick(); startRun(); });
document.getElementById('btn-pause-title').addEventListener('click', () => { audio.unlock(); audio.uiClick(); audio.stopEngine(); setScreen('title'); });
document.getElementById('btn-over-retry').addEventListener('click', () => { audio.unlock(); audio.uiClick(); startRun(); });
document.getElementById('btn-over-title').addEventListener('click', () => { audio.unlock(); audio.uiClick(); setScreen('title'); });

// Resize.
window.addEventListener('resize', () => {
  world.resize(window.innerWidth, window.innerHeight);
});
world.resize(window.innerWidth, window.innerHeight);

// ---- Boot -------------------------------------------------------------------
try {
  if (shotMode) {
    stageShot(shotMode, shotT);
    document.title = 'void-salvage-ok shot=' + shotMode + ' t=' + shotT;
    window.__shotReady = true;
  } else {
    setScreen('title');
    world.poseCamera(0, 8, 0, 1 / 60, true);
    render();
    requestAnimationFrame(frame);
  }
} catch (err) {
  const d = document.getElementById('err');
  if (d) { d.style.display = 'block'; d.textContent = String(err && err.stack || err); }
  document.title = 'void-salvage-error';
  console.error(err);
}
