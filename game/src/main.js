// Almagest: The Gilded Reach — Main state machine, dual-layer space/surface router, and deterministic showcase hooks

import { SoundEngine } from './audio.js';
import { HudController } from './hud.js';
import { stepPhysics } from './physics.js';
import { renderSpace } from './renderer.js';
import { getNearestBody, performSurvey, stepScans, triggerPulseScan, UPGRADES } from './scanner.js';
import { pickBodyOnStarChart, renderStarChart } from './starchart.js';
import { createSurfaceExpedition, excavateNearestSite, stepSurface, SURFACE_H, SURFACE_W, triggerSeismicPing } from './surface.js';
import { renderSurface } from './surfaceRenderer.js';
import { generateSector, isLandable } from './world.js';

const canvas = document.getElementById('main-canvas');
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
const seed = Number(params.get('seed')) || 11;
const shotMode = params.get('shot');

const input = { left: false, right: false, up: false, down: false, shift: false };
let state = createInitialState(seed);
let lastTime = performance.now();

function createInitialState(sectorSeed) {
  const world = generateSector(sectorSeed);
  return {
    mode: 'title', // 'title' | 'space' | 'surface' | 'chart' | 'victory' | 'gameover'
    elapsed: 0,
    data: 85,
    charted: 0,
    monoliths: 0,
    scanCooldown: 0,
    damageCooldown: 0,
    banner: null,
    plottedRoute: [],
    surface: null,
    world,
    scans: [],
    echoes: [],
    particles: [],
    popups: [],
    ship: {
      x: 245,
      y: -78,
      vx: 16,
      vy: 8,
      angle: -0.35,
      fuel: 185,
      maxFuel: 200,
      hull: 100,
      maxHull: 100,
      thrusting: 0,
      rcsDir: 0,
      slingshot: false,
      inStorm: false,
      skimmingBody: null,
      navTarget: null,
      trail: [],
      trailTimer: 0,
      upgrades: { interferometer: false, magnetoSail: false, thermalTreads: false, hullPlating: false },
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
  state.mode = 'space';
  overlayEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  document.getElementById('log-list').innerHTML = '';
  hud.addLog(0, 'Departed Astrolabe Anchorage. Press SPACE to Pulse Scan.', 'normal');
  audio.init();
}

function deployRover(body) {
  if (!isLandable(body)) return;
  state.surface = createSurfaceExpedition(body);
  state.mode = 'surface';
  audio.setThrust(0);
  hud.addLog(state.elapsed, `Deployed Mule-IV Rover onto ${body.name}.`, 'relic');
  hud.showBanner(state, 'SURFACE DEPLOYMENT', body.name.toUpperCase(), 'Drive Rover · SPACE: Seismic Ping · E: Excavate Core · R: Orbit');
  audio.playDiscovery(true);
}

function launchToOrbit() {
  if (state.mode !== 'surface' || !state.surface) return;
  const planetName = state.surface.body.name;
  state.surface = null;
  state.mode = 'space';
  hud.addLog(state.elapsed, `Lander ascended from ${planetName} to orbital flight.`, 'normal');
  audio.playDiscovery(false);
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
    <div class="ov-stat"><strong>${state.charted}</strong><span>WORLDS CHARTED</span></div>
    <div class="ov-stat"><strong>${state.monoliths} / 3</strong><span>OBELISKS</span></div>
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
      hud.addLog(state.elapsed, `Refit installed: ${u.name}`, 'relic');
      hud.showBanner(state, 'ENGINEERING REFIT', u.name.toUpperCase(), u.desc);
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
    hud.addLog(state.elapsed, `Echo lock: ${b.name} (${b.kind})`, 'normal');
    audio.playEcho(b.kind === 'monolith' ? 1.35 : 1.0);
  },
  onLog(msg, kind) {
    hud.addLog(state.elapsed, msg, kind);
    audio.playDiscovery(kind === 'relic');
  },
  onBanner(eyebrow, title, sub) {
    hud.showBanner(state, eyebrow, title, sub);
  },
  onDamage(amount, source) {
    if (state.damageCooldown > 0) return;
    state.damageCooldown = 0.85;
    state.ship.hull = Math.max(0, state.ship.hull - amount);
    hud.addLog(state.elapsed, `Hull stress (-${amount}%): ${source}`, 'warn');
    audio.playDamage();
    if (state.ship.hull <= 0) {
      endExpedition(false, 'ISV Almagest sustained critical structural failure in the Reach.');
    }
  },
  onVictory(body) {
    hud.addLog(state.elapsed, `Activated ${body.name} (+${body.dataReward} Data)!`, 'relic');
    audio.playDiscovery(true);
    endExpedition(true, 'You triangulated all three Ancient Obelisks and awakened the Gilded Sanctuary.');
  },
};

function handlePrimaryAction() {
  if (state.mode === 'surface' && state.surface) {
    excavateNearestSite(state, hooks);
    return;
  }
  if (state.mode === 'space') {
    const { body, clearance } = getNearestBody(state.ship, state.world.bodies);
    if (body && clearance <= 145) {
      if (isLandable(body) && body.scanned) deployRover(body);
      else performSurvey(state, body, hooks);
    }
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') input.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') input.right = true;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') input.up = true;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.down = true;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') input.shift = true;

  if (state.mode === 'title' || state.mode === 'victory' || state.mode === 'gameover') {
    if (e.code === 'Enter' || e.code === 'Space') startExpedition(seed);
    return;
  }

  if (e.code === 'Tab') {
    e.preventDefault();
    if (state.mode === 'space') state.mode = 'chart';
    else if (state.mode === 'chart') state.mode = 'space';
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (state.mode === 'surface' && state.surface) triggerSeismicPing(state.surface, audio);
    else if (state.mode === 'space') triggerPulseScan(state, audio);
  } else if (e.code === 'KeyE') {
    handlePrimaryAction();
  } else if (e.code === 'KeyR' && state.mode === 'surface') {
    launchToOrbit();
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
  audio.init();
  if (state.mode === 'chart') {
    const picked = pickBodyOnStarChart(e.clientX, e.clientY, window.innerWidth, window.innerHeight, state.world.bodies);
    if (picked) {
      state.plottedRoute = [picked];
      state.ship.navTarget = { x: picked.x, y: picked.y };
      hud.addLog(state.elapsed, `Course plotted to ${picked.name}.`, 'normal');
    }
    return;
  }
  if (state.mode === 'space') {
    state.ship.navTarget = {
      x: state.ship.x + (e.clientX - window.innerWidth * 0.5),
      y: state.ship.y + (e.clientY - window.innerHeight * 0.5),
    };
  } else if (state.mode === 'surface' && state.surface) {
    const camX = Math.max(window.innerWidth * 0.5, Math.min(SURFACE_W - window.innerWidth * 0.5, state.surface.rover.x));
    const camY = Math.max(window.innerHeight * 0.5, Math.min(SURFACE_H - window.innerHeight * 0.5, state.surface.rover.y));
    state.surface.rover.navTarget = {
      x: camX + (e.clientX - window.innerWidth * 0.5),
      y: camY + (e.clientY - window.innerHeight * 0.5),
    };
  }
});

btnLaunch.onclick = () => startExpedition(seed);
document.getElementById('btn-scan').onclick = () => {
  if (state.mode === 'surface' && state.surface) triggerSeismicPing(state.surface, audio);
  else if (state.mode === 'space') triggerPulseScan(state, audio);
};
document.getElementById('btn-action').onclick = handlePrimaryAction;
document.getElementById('btn-chart').onclick = () => {
  if (state.mode === 'space') state.mode = 'chart';
  else if (state.mode === 'chart') state.mode = 'space';
};
document.getElementById('btn-orbit').onclick = launchToOrbit;
document.getElementById('btn-upgrade').onclick = openUpgrades;
document.getElementById('btn-close-upgrade').onclick = () => upgradeModal.classList.add('hidden');
document.getElementById('btn-audio').onclick = () => audio.toggle();

// 4 deterministic showcase views for real-code browser verification (shots.json)
function applyShotScene(shot) {
  if (!shot) return;
  startExpedition(seed);

  const pelagia = state.world.bodies.find((b) => b.name === 'Pelagia IV');
  const ochre = state.world.bodies.find((b) => b.name === 'Ochre Sovereign');
  const cinder = state.world.bodies.find((b) => b.name === 'Cinder Basalt');
  const station = state.world.bodies.find((b) => b.name === 'Astrolabe Anchorage');
  const eye = state.world.bodies.find((b) => b.name === 'The Abyssal Eye');
  const ob1 = state.world.bodies.find((b) => b.name.includes('Obelisk I'));
  const ob2 = state.world.bodies.find((b) => b.name.includes('Obelisk II'));
  const ob3 = state.world.bodies.find((b) => b.name.includes('Obelisk III'));
  const cairn = state.world.bodies.find((b) => b.name === 'Relay Cairn');
  const sanctuary = state.world.bodies.find((b) => b.name === 'Gilded Sanctuary');

  if (shot === 'orbital') {
    state.elapsed = 118;
    state.data = 485;
    state.charted = 5;
    state.monoliths = 1;
    // Frame Sun, Textured Ocean World, Ringed Gas Giant, and Anchorage cleanly away from HUD corners
    pelagia.x = 165; pelagia.y = -28; pelagia.scanned = true;
    ochre.x = -255; ochre.y = -20; ochre.scanned = true;
    station.x = -110; station.y = 185; station.scanned = true;
    state.world.bodies[0].x = -10; state.world.bodies[0].y = -265;
    if (ob1) { ob1.scanned = true; ob1.surveyed = true; }

    state.ship.x = 12;
    state.ship.y = 32;
    state.ship.vx = 132;
    state.ship.vy = -58;
    state.ship.angle = -0.38;
    state.ship.thrusting = 1.35;
    state.ship.slingshot = true;
    state.ship.fuel = 142;
    state.ship.hull = 94;
    state.ship.trail = Array.from({ length: 24 }, (_, i) => ({
      x: state.ship.x - i * 14 - Math.sin(i * 0.16) * 28,
      y: state.ship.y + i * 7 + Math.cos(i * 0.14) * 14,
    }));
    state.scans.push({ x: state.ship.x, y: state.ship.y, radius: 248, maxRadius: 580, speed: 650, hitIds: new Set() });
    state.echoes.push({ x: pelagia.x, y: pelagia.y, r: pelagia.radius + 22, maxR: pelagia.radius + 68, life: 0.85, color: '#4ee8d8' });
    hud.addLog(42, 'Skimmed +38t Fuel from Ochre Sovereign', 'fuel');
    hud.addLog(76, 'Triangulated Obelisk I · Zenith (+160 Data) [1/3]', 'relic');
    hud.addLog(112, 'Echo lock: Pelagia IV — Landable Ocean World', 'normal');
  } else if (shot === 'rover') {
    state.elapsed = 164;
    state.data = 640;
    state.charted = 7;
    state.monoliths = 1;
    state.ship.fuel = 142;
    state.ship.hull = 92;
    cinder.scanned = true;
    deployRover(cinder);
    document.getElementById('log-list').innerHTML = '';
    const surf = state.surface;
    surf.lander.x = 520; surf.lander.y = 520;
    surf.rover.x = 760; surf.rover.y = 555;
    surf.rover.angle = -0.22;
    surf.rover.speed = 112;
    surf.rover.battery = 76;
    surf.rover.cargo = 3;
    surf.rover.tracks = Array.from({ length: 42 }, (_, i) => {
      const t = i / 41;
      return {
        x: 540 + t * 220,
        y: 525 + Math.sin(t * 2.6) * 38 + t * 30,
        angle: -0.22 + Math.cos(t * 2.6) * 0.25,
      };
    });
    surf.sites[0].x = 855; surf.sites[0].y = 515; surf.sites[0].revealed = true;
    surf.sites[2].x = 960; surf.sites[2].y = 655; surf.sites[2].revealed = true;
    surf.sites[1].x = 645; surf.sites[1].y = 390; surf.sites[1].revealed = true; surf.sites[1].collected = true;
    surf.pings.push({ x: surf.rover.x, y: surf.rover.y, r: 215, maxR: 460, speed: 440 });
    hud.addLog(132, 'Deployed Mule-IV Rover onto Cinder Basalt', 'normal');
    hud.addLog(148, 'Excavated Magma Isotope Vein (+115 Data, +15t Fuel)', 'fuel');
    hud.addLog(161, 'Seismic echo: Obsidian Thermal Core & Precursor Vault', 'relic');
    hud.showBanner(state, 'SURFACE EXPEDITION · CINDER BASALT', 'SEISMIC LOCK: PRECURSOR FORGE VAULT', 'Excavate core samples to unlock Thermal Treads (+40% yield)');
  } else if (shot === 'singularity') {
    state.elapsed = 235;
    state.data = 1140;
    state.charted = 12;
    state.monoliths = 3;
    state.ship.upgrades.interferometer = true;
    state.ship.upgrades.magnetoSail = true;
    eye.scanned = true;
    ob3.x = eye.x + 250; ob3.y = eye.y - 105; ob3.scanned = true; ob3.surveyed = true;
    if (ob1) { ob1.scanned = true; ob1.surveyed = true; }
    if (ob2) { ob2.scanned = true; ob2.surveyed = true; }
    sanctuary.scanned = true;

    state.ship.x = eye.x + 115;
    state.ship.y = eye.y + 85;
    state.ship.vx = -155;
    state.ship.vy = -128;
    state.ship.angle = -2.38;
    state.ship.thrusting = 1.4;
    state.ship.slingshot = true;
    state.ship.fuel = 118;
    state.ship.hull = 84;
    state.ship.trail = Array.from({ length: 24 }, (_, i) => ({
      x: state.ship.x + i * 13,
      y: state.ship.y + i * 11 - Math.sin(i * 0.2) * 20,
    }));
    state.scans.push({ x: state.ship.x, y: state.ship.y, radius: 270, maxRadius: 980, speed: 650, hitIds: new Set() });
    state.echoes.push({ x: ob3.x, y: ob3.y, r: ob3.radius + 20, maxR: ob3.radius + 68, life: 0.9, color: '#ecc066' });
    state.popups.push({ x: ob3.x, y: ob3.y - 42, text: '+400 DATA · TRIANGULATED', life: 1.8, color: '#ecc066' });
    hud.addLog(195, 'Entered The Abyssal Rim (2.5× Survey Yield)', 'relic');
    hud.addLog(218, 'Slingshot maneuver around The Abyssal Eye (+Δv)', 'fuel');
    hud.addLog(232, 'Triangulated Obelisk III · Omega [3/3] — Sanctuary Open!', 'relic');
    hud.showBanner(state, 'OBELISK TRIANGULATED [3 / 3]', 'CHRONO-ASTROLABE ALIGNED', 'Gilded Sanctuary coordinates unlocked in the Outer Rim');
  } else if (shot === 'starchart') {
    state.elapsed = 210;
    state.data = 920;
    state.charted = 11;
    state.monoliths = 3;
    state.ship.upgrades.interferometer = true;
    state.ship.upgrades.magnetoSail = true;
    state.ship.upgrades.thermalTreads = true;
    state.ship.fuel = 162;
    state.ship.hull = 88;
    for (const b of state.world.bodies) {
      if (b.zone !== 'rim' || b.kind === 'monolith' || b.kind === 'sanctuary' || b.kind === 'singularity') {
        b.scanned = true;
      }
      if (b.kind === 'monolith' || b.kind === 'ocean' || b.kind === 'volcanic') {
        b.surveyed = true;
      }
    }
    const glacis = state.world.bodies.find((b) => b.name === 'Glacis Reach');
    state.ship.x = 460;
    state.ship.y = 320;
    state.ship.angle = 0.85;
    state.plottedRoute = [glacis, sanctuary];
    state.world.storm.active = true;
    state.mode = 'chart';
    hud.addLog(165, 'Installed Magneto-Plasma Sail (-28% Fuel Burn)', 'relic');
    hud.addLog(192, 'Triangulated all 3 Obelisks — Sanctuary Unlocked', 'relic');
    hud.addLog(208, 'Plotted 2-hop route: Glacis Reach → Gilded Sanctuary', 'normal');
  }
}

applyShotScene(shotMode);

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (!shotMode) {
    if (state.banner && state.banner.timer > 0) state.banner.timer = Math.max(0, state.banner.timer - dt);
    if (state.mode === 'space') {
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
        endExpedition(false, 'Xenon reserves depleted far from an orbital anchorage.');
      }
    } else if (state.mode === 'surface' && state.surface) {
      state.elapsed += dt;
      stepSurface(state, input, dt, hooks);
    }
  }

  if (state.mode !== 'title') {
    hud.update(state, {
      onSurvey: (body) => performSurvey(state, body, hooks),
      onLand: (body) => deployRover(body),
      onExcavate: () => excavateNearestSite(state, hooks),
    });
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  if (state.mode === 'surface' && state.surface) {
    renderSurface(ctx, w, h, state, now / 1000);
  } else {
    renderSpace(ctx, w, h, state, now / 1000);
    if (state.mode === 'chart') renderStarChart(ctx, w, h, state);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
