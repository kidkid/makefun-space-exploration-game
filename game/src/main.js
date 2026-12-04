// Main game loop, input handling, upgrades, and deterministic ?shot= preview hooks

import { SoundEngine } from './audio.js';
import { HudController } from './hud.js';
import { stepPhysics } from './physics.js';
import { renderSpace } from './renderer.js';
import { getNearestBody, performSurvey, stepScans, triggerPulseScan, UPGRADES } from './scanner.js';
import { generateSector } from './world.js';

const canvas = document.getElementById('space-canvas');
const ctx = canvas.getContext('2d');
const hudEl = document.getElementById('hud');
const overlayEl = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayCopy = document.getElementById('overlay-copy');
const overlayStats = document.getElementById('overlay-stats');
const btnLaunch = document.getElementById('btn-launch');
const upgradeModal = document.getElementById('upgrade-modal');
const upgradeList = document.getElementById('upgrade-list');

const audio = new SoundEngine();
const hud = new HudController();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shotMode = params.get('shot');

const input = { left: false, right: false, up: false, down: false, shift: false };
let state = createInitialState(seed);
let lastTime = performance.now();

function createInitialState(sectorSeed) {
  const world = generateSector(sectorSeed);
  return {
    mode: 'title',
    elapsed: 0,
    data: 60,
    charted: 0,
    monoliths: 0,
    scanCooldown: 0,
    damageCooldown: 0,
    world,
    scans: [],
    particles: [],
    popups: [],
    ship: {
      x: 245,
      y: -85,
      vx: 14,
      vy: 6,
      angle: -0.45,
      fuel: 185,
      maxFuel: 200,
      hull: 100,
      maxHull: 100,
      thrusting: 0,
      slingshot: false,
      skimmingBody: null,
      navTarget: null,
      trail: [],
      trailTimer: 0,
      upgrades: { interferometer: false, magnetoSail: false, hullPlating: false },
    },
  };
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function startExpedition(freshSeed = seed) {
  state = createInitialState(freshSeed);
  state.mode = 'playing';
  overlayEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  document.getElementById('log-list').innerHTML = '';
  hud.addLog(0, 'Undocked from Outpost Astrolabe. Press SPACE to Pulse Scan.', 'normal');
  audio.init();
}

function endExpedition(victory, reason) {
  state.mode = victory ? 'victory' : 'gameover';
  audio.setThrust(0);
  overlayEl.classList.remove('hidden');
  overlayTitle.textContent = victory ? 'SANCTUARY UNLOCKED' : 'EXPEDITION LOST';
  overlayCopy.textContent = reason;
  overlayStats.classList.remove('hidden');
  overlayStats.innerHTML = `
    <div class="ov-stat"><strong>✦ ${state.data}</strong><span>SURVEY DATA</span></div>
    <div class="ov-stat"><strong>${state.charted}</strong><span>SITES CHARTED</span></div>
    <div class="ov-stat"><strong>${state.monoliths} / 3</strong><span>MONOLITHS</span></div>
  `;
  btnLaunch.textContent = 'NEW EXPEDITION';
}

function openUpgrades() {
  upgradeList.innerHTML = '';
  for (const u of UPGRADES) {
    const owned = state.ship.upgrades[u.id];
    const row = document.createElement('div');
    row.className = 'upgrade-item';
    row.innerHTML = `<div><h3>${u.name}</h3><p>${u.desc}</p></div>`;
    const btn = document.createElement('button');
    btn.className = owned ? 'mod-btn' : 'mod-btn primary';
    btn.type = 'button';
    btn.disabled = owned || state.data < u.cost;
    btn.textContent = owned ? 'INSTALLED' : `INSTALL (✦ ${u.cost})`;
    btn.onclick = () => {
      if (owned || state.data < u.cost) return;
      state.data -= u.cost;
      state.ship.upgrades[u.id] = true;
      if (u.id === 'hullPlating') {
        state.ship.maxHull = 140;
        state.ship.hull = Math.min(140, state.ship.hull + 40);
      }
      hud.addLog(state.elapsed, `Installed ${u.name}`, 'relic');
      audio.playDiscovery(true);
      openUpgrades();
    };
    row.appendChild(btn);
    upgradeList.appendChild(row);
  }
  upgradeModal.classList.remove('hidden');
}

const hooks = {
  onScanReveal(b) {
    hud.addLog(state.elapsed, `Scanner echo: ${b.name} (${b.kind})`, 'normal');
    audio.playEcho(b.kind === 'monolith' ? 1.35 : 1.0);
  },
  onLog(msg, kind) {
    hud.addLog(state.elapsed, msg, kind);
    audio.playDiscovery(kind === 'relic');
  },
  onDamage(amount, source) {
    if (state.damageCooldown > 0) return;
    state.damageCooldown = 0.75;
    state.ship.hull = Math.max(0, state.ship.hull - amount);
    hud.addLog(state.elapsed, `Hull impact (-${amount}%): ${source}`, 'warn');
    audio.playDamage();
    if (state.ship.hull <= 0) {
      endExpedition(false, 'ISV Vespera suffered critical hull failure in deep space.');
    }
  },
  onVictory(body) {
    hud.addLog(state.elapsed, `Activated ${body.name} (+${body.dataReward} Data)!`, 'relic');
    audio.playDiscovery(true);
    endExpedition(true, 'You triangulated all three Monoliths and opened the Abyssal Sanctuary.');
  },
};

// Keyboard & mouse controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = true;

  if (state.mode !== 'playing') {
    if (e.code === 'Enter' || e.code === 'Space') startExpedition(seed);
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    triggerPulseScan(state, audio);
  } else if (e.code === 'KeyE') {
    const { body } = getNearestBody(state.ship, state.world.bodies);
    performSurvey(state, body, hooks);
  } else if (e.code === 'KeyU') {
    if (upgradeModal.classList.contains('hidden')) openUpgrades();
    else upgradeModal.classList.add('hidden');
  } else if (e.code === 'KeyM') {
    audio.toggle();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = false;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = false;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = false;
});

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing') return;
  audio.init();
  const wx = state.ship.x + (e.clientX - window.innerWidth * 0.5);
  const wy = state.ship.y + (e.clientY - window.innerHeight * 0.5);
  state.ship.navTarget = { x: wx, y: wy };
});

btnLaunch.onclick = () => startExpedition(seed);
document.getElementById('btn-scan').onclick = () => triggerPulseScan(state, audio);
document.getElementById('btn-survey').onclick = () => {
  const { body } = getNearestBody(state.ship, state.world.bodies);
  performSurvey(state, body, hooks);
};
document.getElementById('btn-upgrade').onclick = () => openUpgrades();
document.getElementById('btn-close-upgrade').onclick = () => upgradeModal.classList.add('hidden');
document.getElementById('btn-audio').onclick = () => audio.toggle();

// Deterministic ?shot= scenes for automated verification
if (shotMode === 'overview') {
  startExpedition(seed);
  state.elapsed = 42;
  state.data = 235;
  state.charted = 3;
  state.world.bodies[2].scanned = true;
  state.world.bodies[2].surveyed = true;
  state.world.bodies[3].scanned = true;
  state.ship.x = state.world.bodies[2].x - 110;
  state.ship.y = state.world.bodies[2].y + 70;
  state.ship.vx = 95;
  state.ship.vy = -42;
  state.ship.thrusting = 1.1;
  state.ship.fuel = 148;
  state.ship.trail = Array.from({ length: 14 }, (_, i) => ({ x: state.ship.x - i * 16, y: state.ship.y + i * 7 }));
  hud.addLog(18, 'Scanner echo: ' + state.world.bodies[3].name, 'normal');
  hud.addLog(34, 'Surveyed ' + state.world.bodies[2].name + ' (+85 Data)', 'normal');
} else if (shotMode === 'scan') {
  startExpedition(seed);
  state.elapsed = 96;
  state.data = 390;
  state.charted = 6;
  state.monoliths = 1;
  const gas = state.world.bodies.find((b) => b.kind === 'gas');
  gas.scanned = true;
  state.ship.x = gas.x - 95;
  state.ship.y = gas.y - 45;
  state.ship.vx = 110;
  state.ship.vy = 68;
  state.ship.angle = 0.55;
  state.ship.thrusting = 1.0;
  state.ship.fuel = 164;
  state.scans.push({ x: state.ship.x, y: state.ship.y, radius: 220, maxRadius: 540, speed: 620, hitIds: new Set() });
  hud.addLog(62, 'Skimmed +34t Fuel from ' + gas.name, 'fuel');
  hud.addLog(88, 'Triangulated Monolith Alpha [1/3]', 'relic');
} else if (shotMode === 'rim') {
  startExpedition(seed);
  state.elapsed = 175;
  state.data = 780;
  state.charted = 11;
  state.monoliths = 2;
  const sing = state.world.bodies.find((b) => b.kind === 'singularity');
  sing.scanned = true;
  state.ship.x = sing.x + 125;
  state.ship.y = sing.y - 80;
  state.ship.vx = -150;
  state.ship.vy = -110;
  state.ship.angle = -2.45;
  state.ship.slingshot = true;
  state.ship.fuel = 112;
  state.ship.hull = 84;
  hud.addLog(140, 'Entered The Abyssal Rim (2.5x Data)', 'relic');
  hud.addLog(168, 'Gravity slingshot active near ' + sing.name, 'normal');
} else if (shotMode === 'summary') {
  startExpedition(seed);
  state.elapsed = 240;
  state.data = 1420;
  state.charted = 15;
  state.monoliths = 3;
  endExpedition(true, 'You triangulated all three Monoliths and opened the Abyssal Sanctuary.');
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (state.mode === 'playing' && !shotMode) {
    state.elapsed += dt;
    if (state.damageCooldown > 0) state.damageCooldown = Math.max(0, state.damageCooldown - dt);
    stepPhysics(state, input, dt, hooks);
    stepScans(state, dt, hooks);
    audio.setThrust(state.ship.thrusting);

    for (let i = state.popups.length - 1; i >= 0; i--) {
      state.popups[i].life -= dt;
      if (state.popups[i].life <= 0) state.popups.splice(i, 1);
    }

    if (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 8) {
      endExpedition(false, 'Reserves depleted: ISV Vespera ran out of fuel far from a relay dock.');
    }
  }

  if (state.mode !== 'title') {
    hud.update(state, (body) => performSurvey(state, body, hooks));
  }
  renderSpace(ctx, window.innerWidth, window.innerHeight, state, now / 1000);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
