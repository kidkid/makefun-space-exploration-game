// Seeded procedural 3-zone star sector, solar storm cycle, and textured celestial bodies

import { bakeBodyTexture } from './textures.js';

export const WORLD_RADIUS = 2550;

export const ZONES = [
  { id: 'inner', name: 'INNER HELIOSPHERE', maxDist: 880, color: '#4ee8d8', multiplier: 1.0 },
  { id: 'shoals', name: 'THE AMBER SHOALS', maxDist: 1680, color: '#ecc066', multiplier: 1.6 },
  { id: 'rim', name: 'THE ABYSSAL RIM', maxDist: 2560, color: '#b88aff', multiplier: 2.5 },
];

export function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getZoneForPos(x, y) {
  const d = Math.hypot(x, y);
  for (const z of ZONES) {
    if (d <= z.maxDist) return z;
  }
  return ZONES[ZONES.length - 1];
}

export function isLandable(body) {
  return body && (body.kind === 'ocean' || body.kind === 'volcanic' || body.kind === 'cryo');
}

export function generateSector(seed = 11) {
  const rng = createRng(seed);
  const bodies = [];
  const nebulae = [];
  const asteroids = [];
  const stars = [];

  // Central Star: Solis Almagest
  bodies.push({
    id: 'star-central',
    name: 'Solis Almagest',
    kind: 'star',
    x: 0,
    y: 0,
    radius: 86,
    mass: 440000,
    color: '#ffd16b',
    glow: '#ff8a34',
    ring: false,
    scanned: true,
    surveyed: true,
    zone: 'inner',
    desc: 'Golden K-class primary illuminating the Gilded Reach. Periodic coronal flares sweep outward.',
    dataReward: 0,
    fuelYield: 0,
    seed: 101,
  });

  // Home Cartography Dock
  bodies.push({
    id: 'station-origin',
    name: 'Astrolabe Anchorage',
    kind: 'station',
    x: 245,
    y: -145,
    radius: 28,
    mass: 0,
    color: '#ecc066',
    glow: '#4ee8d8',
    ring: false,
    scanned: true,
    surveyed: true,
    zone: 'inner',
    desc: 'Brass-ringed orbital anchorage. Refuels xenon reserves, repairs hull plates, and calibrates rover gear.',
    dataReward: 0,
    fuelYield: 100,
    seed: 102,
  });

  const definitions = [
    // Inner Heliosphere — richly clustered so multiple iconic places frame together
    {
      name: 'Pelagia IV', kind: 'ocean', dist: 410, angle: 0.42, r: 44, mass: 140000,
      color: '#2b9dff', glow: '#5eeeff', landable: true,
      desc: 'Archipelago ocean world under drifting trade clouds. Deploy rover on sunlit coral atolls.',
    },
    {
      name: 'Ochre Sovereign', kind: 'gas', dist: 560, angle: 2.38, r: 66, mass: 270000,
      color: '#e59d52', glow: '#ffd68c', ring: true, ringAngle: -0.28,
      desc: 'Banded amber gas giant with icy rings. Skim its upper corridor to siphon xenon-hydrogen fuel.',
    },
    {
      name: 'Cinder Basalt', kind: 'volcanic', dist: 485, angle: 4.02, r: 38, mass: 115000,
      color: '#d9534f', glow: '#ff9040', landable: true,
      desc: 'Tectonic caldera world veined with magma fissures. High-value Thermal Core outcrops on surface.',
    },
    {
      name: 'Hulk Meridian', kind: 'derelict', dist: 720, angle: 5.32, r: 25, mass: 0,
      color: '#9aa8c4', glow: '#4ee8d8',
      desc: 'Drifting brass-era survey frigate. Contains intact star charts and emergency fuel cells.',
    },
    {
      name: 'Obelisk I · Zenith', kind: 'monolith', dist: 785, angle: 1.48, r: 28, mass: 55000,
      color: '#ecc066', glow: '#ffe28a',
      desc: 'First Precursor Obelisk. Scanning calibrates vector 1/3 toward the Gilded Sanctuary.',
    },

    // The Amber Shoals
    {
      name: 'Glacis Reach', kind: 'cryo', dist: 1090, angle: 0.88, r: 42, mass: 135000,
      color: '#88dfff', glow: '#c8f6ff', landable: true,
      desc: 'Fractured cryo-crystalline world. Surface rover can drill buried Aether ice cores.',
    },
    {
      name: 'Saffron Titan', kind: 'gas', dist: 1240, angle: 2.86, r: 72, mass: 300000,
      color: '#cc7b44', glow: '#ffbe66', ring: true, ringAngle: 0.24,
      desc: 'Storm-swept super-giant in the Amber Shoals. Generous fuel skim corridor for deep-rim hops.',
    },
    {
      name: 'Relay Cairn', kind: 'station', dist: 1310, angle: 4.38, r: 28, mass: 0,
      color: '#ecc066', glow: '#4ee8d8',
      desc: 'Forward automated fuel & repair anchorage on the Shoals frontier.',
    },
    {
      name: 'Pyrite Caldera', kind: 'volcanic', dist: 1060, angle: 3.55, r: 36, mass: 110000,
      color: '#c9433d', glow: '#ff7040', landable: true,
      desc: 'Sulfurous forge moon rich in precursor alloy veins. Surface landing supported.',
    },
    {
      name: 'Ark Halcyon', kind: 'derelict', dist: 1460, angle: 5.72, r: 26, mass: 0,
      color: '#a8b6cf', glow: '#ecc066',
      desc: 'Precursor cartography ark. Houses Magneto-Sail telemetry and salvage fuel.',
    },
    {
      name: 'Obelisk II · Nadir', kind: 'monolith', dist: 1520, angle: 1.96, r: 29, mass: 60000,
      color: '#ecc066', glow: '#ffe28a',
      desc: 'Second Precursor Obelisk. Resonates with sub-space harmonics across the Shoals.',
    },
    {
      name: 'Rime Comet', kind: 'comet', dist: 1190, angle: 0.08, r: 24, mass: 30000,
      color: '#8ceeff', glow: '#e0fbff',
      desc: 'Ionized ice comet trailing pale plasma. Harvests clean fuel and cryo-isotopes.',
    },

    // The Abyssal Rim
    {
      name: 'The Abyssal Eye', kind: 'singularity', dist: 1960, angle: 3.12, r: 48, mass: 520000,
      color: '#0a0616', glow: '#b88aff', ring: true, ringAngle: -0.26,
      desc: 'Collapsed magnetar singularity with warped accretion disk. Extreme gravity slingshot reward.',
    },
    {
      name: 'Vespera Pelagos', kind: 'ocean', dist: 1920, angle: 0.68, r: 44, mass: 150000,
      color: '#4e63e8', glow: '#99a8ff', landable: true,
      desc: 'Twilight ocean planet illuminated by permanent auroral storms. Land rover to chart ruins.',
    },
    {
      name: 'Amethyst Giant', kind: 'gas', dist: 2110, angle: 4.92, r: 68, mass: 310000,
      color: '#7856b8', glow: '#c89eff', ring: true, ringAngle: 0.31,
      desc: 'Deep-rim violet ice giant holding dense deuterium pockets.',
    },
    {
      name: 'Obelisk III · Omega', kind: 'monolith', dist: 2160, angle: 2.26, r: 30, mass: 65000,
      color: '#ecc066', glow: '#ffe28a',
      desc: 'Final Precursor Obelisk. Completes triangulation of the Gilded Sanctuary.',
    },
    {
      name: 'Gilded Sanctuary', kind: 'sanctuary', dist: 2340, angle: 1.24, r: 42, mass: 95000,
      color: '#ecc066', glow: '#4ee8d8', ring: true, ringAngle: 0.14,
      desc: 'The Precursor Astrolabe Vault at the edge of the Reach. Unlocked by all 3 Obelisks.',
    },
  ];

  definitions.forEach((def, idx) => {
    const angle = def.angle + (rng() - 0.5) * 0.12;
    const dist = def.dist + (rng() - 0.5) * 35;
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;
    const zone = getZoneForPos(x, y);
    const baseData = def.kind === 'sanctuary' ? 420 : def.kind === 'singularity' ? 240 : def.kind === 'monolith' ? 160 : def.kind === 'derelict' ? 120 : 95;

    bodies.push({
      id: `body-${idx}`,
      name: def.name,
      kind: def.kind,
      x,
      y,
      radius: def.r,
      mass: def.mass,
      color: def.color,
      glow: def.glow,
      ring: Boolean(def.ring),
      ringAngle: def.ringAngle ?? -0.25,
      scanned: false,
      surveyed: false,
      surfaceCleared: false,
      skimmedFuel: 0,
      maxSkimFuel: def.kind === 'gas' ? 85 : 0,
      zone: zone.id,
      desc: def.desc,
      dataReward: Math.round(baseData * zone.multiplier),
      fuelYield: def.kind === 'station' ? 100 : def.kind === 'comet' ? 55 : def.kind === 'derelict' ? 40 : 0,
      seed: 200 + idx * 37,
    });
  });

  // Pre-bake procedural pixel-level textures for spherical worlds & stars
  for (const b of bodies) {
    if (b.kind === 'star' || b.kind === 'ocean' || b.kind === 'gas' || b.kind === 'volcanic' || b.kind === 'cryo' || b.kind === 'comet' || b.kind === 'singularity') {
      b.texture = bakeBodyTexture(b);
    }
  }

  // Rich multi-layered painted nebulae clouds
  const nebulaPalettes = {
    inner: ['rgba(36, 134, 184, 0.16)', 'rgba(218, 146, 58, 0.14)', 'rgba(68, 198, 194, 0.11)'],
    shoals: ['rgba(226, 138, 48, 0.18)', 'rgba(182, 86, 54, 0.14)', 'rgba(72, 166, 182, 0.12)'],
    rim: ['rgba(136, 78, 224, 0.2)', 'rgba(218, 152, 74, 0.12)', 'rgba(74, 108, 220, 0.16)'],
  };
  for (let i = 0; i < 42; i++) {
    const d = 220 + rng() * 2250;
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const z = getZoneForPos(x, y);
    const pal = nebulaPalettes[z.id];
    nebulae.push({
      x,
      y,
      r: 240 + rng() * 440,
      color: pal[i % pal.length],
    });
  }

  // Sunlit faceted asteroids clustered in belts
  for (let i = 0; i < 110; i++) {
    const belt = i < 20 ? 520 + rng() * 190 : i < 65 ? 960 + rng() * 580 : 1760 + rng() * 640;
    const a = rng() * Math.PI * 2;
    asteroids.push({
      x: Math.cos(a) * belt,
      y: Math.sin(a) * belt,
      vx: (rng() - 0.5) * 9,
      vy: (rng() - 0.5) * 9,
      r: 6 + rng() * 15,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 0.7,
      sides: 6 + Math.floor(rng() * 4),
      crystal: rng() > 0.72,
    });
  }

  // Dense multi-depth starfield with bright diffraction-spike beacon stars
  for (let i = 0; i < 1200; i++) {
    const bright = rng() > 0.945;
    stars.push({
      x: (rng() - 0.5) * 6200,
      y: (rng() - 0.5) * 6200,
      size: bright ? 2.1 + rng() * 1.4 : 0.65 + rng() * 1.45,
      depth: 0.14 + rng() * 0.58,
      alpha: bright ? 0.95 : 0.35 + rng() * 0.6,
      bright,
      tint: rng() > 0.78 ? '#ffe1a6' : rng() > 0.54 ? '#a8ecff' : rng() > 0.44 ? '#d8c2ff' : '#ffffff',
    });
  }

  return {
    bodies,
    nebulae,
    asteroids,
    stars,
    storm: { angle: 1.1, width: 0.45, speed: 0.09, active: false, timer: 24 },
  };
}
