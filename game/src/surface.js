// Procedural planetary surface expedition: heightmap terrain, 6-wheeled rover, seismic scan, and core drilling

import { fbm } from './textures.js';
import { createRng } from './world.js';

export const SURFACE_W = 1600;
export const SURFACE_H = 1040;

export function createSurfaceExpedition(body) {
  const rng = createRng(body.seed * 13 + 7);
  const biome = body.kind; // 'volcanic' | 'ocean' | 'cryo'

  const lander = { x: 420, y: 540 };
  const rover = {
    x: lander.x + 86,
    y: lander.y + 24,
    angle: -0.25,
    speed: 0,
    battery: 100,
    maxBattery: 100,
    cargo: 0,
    maxCargo: 5,
    tracks: [],
    trackTimer: 0,
    navTarget: null,
  };

  // Sculpted craters & pools
  const craters = [];
  for (let i = 0; i < 16; i++) {
    craters.push({
      x: 120 + rng() * (SURFACE_W - 240),
      y: 120 + rng() * (SURFACE_H - 240),
      r: 36 + rng() * 78,
    });
  }

  // Excavatable surface sites (crystal veins, thermal cores, precursor ruins)
  const siteTemplates = biome === 'volcanic'
    ? [
        { kind: 'crystal', name: 'Obsidian Thermal Core', data: 140, fuel: 18 },
        { kind: 'crystal', name: 'Magma Isotope Vein', data: 115, fuel: 15 },
        { kind: 'relic', name: 'Precursor Forge Vault', data: 210, fuel: 0 },
        { kind: 'crystal', name: 'Basalt Sulfide Cluster', data: 105, fuel: 12 },
        { kind: 'crystal', name: 'Deep Caldera Shard', data: 130, fuel: 20 },
      ]
    : biome === 'cryo'
    ? [
        { kind: 'crystal', name: 'Aether Ice Core', data: 135, fuel: 28 },
        { kind: 'crystal', name: 'Cryo-Quartz Outcrop', data: 110, fuel: 22 },
        { kind: 'relic', name: 'Frozen Astrolabe Shrine', data: 220, fuel: 0 },
        { kind: 'crystal', name: 'Sub-Glacial Brine Pocket', data: 125, fuel: 24 },
        { kind: 'crystal', name: 'Glacial Prism Cluster', data: 140, fuel: 18 },
      ]
    : [
        { kind: 'crystal', name: 'Bioluminescent Reef Core', data: 130, fuel: 15 },
        { kind: 'crystal', name: 'Pelagic Mineral Vent', data: 115, fuel: 18 },
        { kind: 'relic', name: 'Sunken Cartographer Arch', data: 200, fuel: 0 },
        { kind: 'crystal', name: 'Coral Atoll Specimen', data: 105, fuel: 12 },
        { kind: 'crystal', name: 'Tidal Crystal Geode', data: 125, fuel: 16 },
      ];

  const sites = siteTemplates.map((tpl, idx) => {
    const angle = (idx / siteTemplates.length) * Math.PI * 1.65 - 0.6;
    const dist = 240 + (idx % 3) * 145 + rng() * 90;
    const sx = Math.max(150, Math.min(SURFACE_W - 150, lander.x + Math.cos(angle) * dist + 180));
    const sy = Math.max(130, Math.min(SURFACE_H - 130, lander.y + Math.sin(angle) * dist * 0.72));
    return {
      id: `surf-${idx}`,
      ...tpl,
      x: sx,
      y: sy,
      revealed: idx < 2,
      collected: false,
    };
  });

  // Ambient weather motes (ash, snow, bioluminescent mist)
  const motes = [];
  for (let i = 0; i < 65; i++) {
    motes.push({
      x: rng() * SURFACE_W,
      y: rng() * SURFACE_H,
      vx: 14 + rng() * 24,
      vy: (rng() - 0.5) * 12,
      size: 1.5 + rng() * 2.5,
      alpha: 0.35 + rng() * 0.55,
    });
  }

  return {
    body,
    biome,
    lander,
    rover,
    craters,
    sites,
    motes,
    pings: [],
    sparks: [],
    terrainCanvas: bakeTerrainCanvas(body, biome, craters),
  };
}

function bakeTerrainCanvas(body, biome, craters) {
  const scale = 2;
  const w = SURFACE_W / scale;
  const h = SURFACE_H / scale;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const seed = body.seed * 7 + 13;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const wx = px * scale;
      const wy = py * scale;
      let elev = fbm(px * 0.011, py * 0.011, seed, 5);
      const elevR = fbm((px + 2) * 0.011, py * 0.011, seed, 4);
      const elevD = fbm(px * 0.011, (py + 2) * 0.011, seed, 4);

      // Add crater depressions and raised rims
      for (const c of craters) {
        const d = Math.hypot(wx - c.x, wy - c.y) / c.r;
        if (d < 1.25) {
          if (d < 0.82) elev -= (1 - d / 0.82) * 0.19;
          else elev += Math.sin(((d - 0.82) / 0.43) * Math.PI) * 0.09;
        }
      }

      // Directional sunlight hill-shading
      const slope = (elev - elevR) * 6.5 + (elev - elevD) * 5.0;
      const shade = Math.max(0.55, Math.min(1.42, 0.96 + slope));

      // Topographic elevation contour lines
      const band = Math.abs((elev * 14) - Math.round(elev * 14));
      const contour = band < 0.045 ? 0.84 : 1.0;

      let r = 80; let g = 70; let b = 70;
      if (biome === 'volcanic') {
        if (elev < 0.29) {
          // Glowing crimson-amber magma rivers & fissures
          const glow = 1 - elev / 0.29;
          r = 250; g = 104 + glow * 115; b = 28;
        } else if (elev < 0.34) {
          // Scorched ember rim
          r = 165 * shade; g = 58 * shade; b = 32 * shade;
        } else if (elev < 0.57) {
          r = 76 * shade * contour; g = 48 * shade * contour; b = 46 * shade * contour;
        } else {
          r = 138 * shade * contour; g = 82 * shade * contour; b = 58 * shade * contour;
        }
      } else if (biome === 'cryo') {
        if (elev < 0.38) {
          r = 46 * shade; g = 112 * shade; b = 158 * shade;
        } else if (elev < 0.62) {
          r = 128 * shade * contour; g = 178 * shade * contour; b = 204 * shade * contour;
        } else {
          r = 198 * shade * contour; g = 228 * shade * contour; b = 242 * shade * contour;
        }
      } else {
        if (elev < 0.41) {
          r = 26 * shade; g = 98 * shade; b = 136 * shade;
        } else if (elev < 0.52) {
          r = 166 * shade * contour; g = 148 * shade * contour; b = 104 * shade * contour;
        } else {
          r = 72 * shade * contour; g = 126 * shade * contour; b = 88 * shade * contour;
        }
      }

      const idx = (py * w + px) * 4;
      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function triggerSeismicPing(surface, audio) {
  surface.pings.push({
    x: surface.rover.x,
    y: surface.rover.y,
    r: 16,
    maxR: 460,
    speed: 440,
  });
  audio.playPulseScan();
}

export function stepSurface(state, input, dt, hooks) {
  const surf = state.surface;
  const { rover, lander, sites, motes, pings, sparks } = surf;
  const upgraded = state.ship.upgrades.thermalTreads;

  const turnSpeed = 2.8;
  let drive = 0;
  if (input.left) rover.angle -= turnSpeed * dt;
  if (input.right) rover.angle += turnSpeed * dt;
  if (input.up) drive = 1;
  if (input.down) drive = -0.65;

  if (rover.navTarget && !input.left && !input.right && !input.up) {
    const dx = rover.navTarget.x - rover.x;
    const dy = rover.navTarget.y - rover.y;
    const d = Math.hypot(dx, dy);
    if (d < 22) {
      rover.navTarget = null;
    } else {
      const desired = Math.atan2(dy, dx);
      let diff = desired - rover.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rover.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnSpeed * 1.3 * dt);
      if (Math.abs(diff) < 0.7) drive = 0.9;
    }
  }

  const maxSpd = upgraded ? 178 : 138;
  if (drive !== 0 && rover.battery > 0) {
    rover.speed = drive * maxSpd;
    rover.battery = Math.max(0, rover.battery - (upgraded ? 2.1 : 3.2) * dt);
  } else {
    rover.speed *= Math.pow(0.08, dt);
  }

  rover.x = Math.max(48, Math.min(SURFACE_W - 48, rover.x + Math.cos(rover.angle) * rover.speed * dt));
  rover.y = Math.max(48, Math.min(SURFACE_H - 48, rover.y + Math.sin(rover.angle) * rover.speed * dt));

  // Recharge battery near descent lander
  if (Math.hypot(rover.x - lander.x, rover.y - lander.y) < 115) {
    rover.battery = Math.min(rover.maxBattery, rover.battery + 28 * dt);
  }

  // Record persistent dual tire tracks
  rover.trackTimer += dt;
  if (Math.abs(rover.speed) > 18 && rover.trackTimer >= 0.06) {
    rover.trackTimer = 0;
    rover.tracks.push({ x: rover.x, y: rover.y, angle: rover.angle });
    if (rover.tracks.length > 260) rover.tracks.shift();
  }

  // Seismic pings reveal buried outcrops
  for (let i = pings.length - 1; i >= 0; i--) {
    const p = pings[i];
    p.r += p.speed * dt;
    for (const s of sites) {
      if (!s.revealed && Math.hypot(s.x - p.x, s.y - p.y) <= p.r) {
        s.revealed = true;
        hooks.onLog(`Seismic echo on ${surf.body.name}: ${s.name}`, 'normal');
      }
    }
    if (p.r >= p.maxR) pings.splice(i, 1);
  }

  // Weather motes
  for (const m of motes) {
    m.x = (m.x + m.vx * dt + SURFACE_W) % SURFACE_W;
    m.y = (m.y + m.vy * dt + SURFACE_H) % SURFACE_H;
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.life -= dt;
    if (sp.life <= 0) sparks.splice(i, 1);
  }
}

export function excavateNearestSite(state, hooks) {
  const surf = state.surface;
  const { rover, sites } = surf;
  let target = null;
  let best = 92;
  for (const s of sites) {
    if (s.collected) continue;
    const d = Math.hypot(s.x - rover.x, s.y - rover.y);
    if (d < best) {
      best = d;
      target = s;
    }
  }
  if (!target) return false;

  target.revealed = true;
  target.collected = true;
  const mult = state.ship.upgrades.thermalTreads ? 1.4 : 1.0;
  const dataGain = Math.round(target.data * mult);
  state.data += dataGain;
  rover.cargo = Math.min(rover.maxCargo, rover.cargo + 1);
  if (target.fuel > 0) {
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + target.fuel);
  }

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    surf.sparks.push({
      x: target.x,
      y: target.y,
      vx: Math.cos(a) * (40 + Math.random() * 65),
      vy: Math.sin(a) * (40 + Math.random() * 65),
      life: 0.55,
      color: target.kind === 'relic' ? '#ecc066' : '#4ee8d8',
    });
  }

  const fuelTag = target.fuel > 0 ? `, +${target.fuel}t Fuel` : '';
  hooks.onLog(`Excavated ${target.name} (+${dataGain} Data${fuelTag})`, target.kind === 'relic' ? 'relic' : 'fuel');
  hooks.onBanner(
    target.kind === 'relic' ? 'SURFACE RELIC RECOVERED' : 'CORE SAMPLE EXTRACTED',
    target.name.toUpperCase(),
    `+${dataGain} Survey Data${fuelTag} · Cargo ${rover.cargo}/${rover.maxCargo}`
  );

  if (!surf.body.surveyed) {
    surf.body.scanned = true;
    surf.body.surveyed = true;
    state.charted += 1;
  }
  return true;
}
