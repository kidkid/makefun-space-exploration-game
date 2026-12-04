// Seeded procedural star sector generator across 3 distinct exploration zones

export const WORLD_RADIUS = 2550;

export const ZONES = [
  { id: 'inner', name: 'INNER HELIOSPHERE', maxDist: 880, color: '#4de3ff', multiplier: 1 },
  { id: 'shoals', name: 'THE AMBER SHOALS', maxDist: 1680, color: '#ffb84d', multiplier: 1.5 },
  { id: 'rim', name: 'THE ABYSSAL RIM', maxDist: 2600, color: '#b47cff', multiplier: 2.5 },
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

const PREFIXES = ['Aurelia', 'Thalassa', 'Pyros', 'Kestrel', 'Vesper', 'Cinder', 'Nereid', 'Boreal', 'Sable', 'Halcyon', 'Solis', 'Cygnus', 'Ochre', 'Veridian', 'Tarsus', 'Pelagia', 'Zephyr', 'Lyra'];
const SUFFIXES = ['Prime', 'IV', 'Major', 'IX', 'Reach', 'Drift', 'Station', 'Hollow', 'Shoal', 'Veil', 'Sanctum', 'Relay'];

export function generateSector(seed = 7) {
  const rng = createRng(seed);
  const bodies = [];
  const nebulae = [];
  const asteroids = [];
  const stars = [];

  // Central beacon star (Helios Vespera)
  bodies.push({
    id: 'star-central',
    name: 'Helios Vespera',
    kind: 'star',
    x: 0,
    y: 0,
    radius: 78,
    mass: 420000,
    color: '#ffd269',
    glow: '#ff7a2e',
    ring: false,
    scanned: true,
    surveyed: true,
    zone: 'inner',
    desc: 'A warm K-type primary anchoring the Inner Heliosphere. Keep clear of its corona.',
    dataReward: 0,
    fuelYield: 0,
  });

  // Home Relay Station near starting orbit
  bodies.push({
    id: 'station-origin',
    name: 'Outpost Astrolabe',
    kind: 'station',
    x: 245,
    y: -155,
    radius: 26,
    mass: 0,
    color: '#6fffe9',
    glow: '#4de3ff',
    ring: false,
    scanned: true,
    surveyed: true,
    zone: 'inner',
    desc: 'Orbital cartography dock. Refuels reserves, patches hull plating, and installs upgrades.',
    dataReward: 0,
    fuelYield: 90,
  });

  const templates = [
    // Inner Heliosphere (5 sites)
    { kind: 'ocean', dist: [360, 500], angle: 0.55, r: 34, mass: 120000, col: '#2b9dff', glow: '#6be8ff', desc: 'Tidal ocean world with bioluminescent reefs. Sub-surface probe yields rich data.' },
    { kind: 'gas', dist: [560, 700], angle: 2.35, r: 52, mass: 230000, col: '#e2a35b', glow: '#ffd28a', ring: true, desc: 'Ringed gas giant. Skim its upper atmosphere along the cyan arc to siphon hydrogen fuel.' },
    { kind: 'volcanic', dist: [440, 620], angle: 4.1, r: 28, mass: 95000, col: '#d9534f', glow: '#ff9642', desc: 'Tectonic forge moon rich in heavy isotopes and thermal vents.' },
    { kind: 'derelict', dist: [680, 820], angle: 5.3, r: 22, mass: 0, col: '#90a4be', glow: '#4de3ff', desc: 'Drifting survey hulk from an earlier expedition. Holds intact star charts.' },
    { kind: 'monolith', dist: [760, 860], angle: 1.45, r: 24, mass: 45000, col: '#ffe073', glow: '#ffe073', desc: 'Ancient Monolith I. Scanning it calibrates one vector toward the Abyssal Sanctuary.' },

    // The Amber Shoals (7 sites)
    { kind: 'gas', dist: [1020, 1220], angle: 0.9, r: 58, mass: 270000, col: '#c97848', glow: '#ffb84d', ring: true, desc: 'Turbulent amber super-giant. Rich atmospheric hydrogen reserves for daring pilots.' },
    { kind: 'ocean', dist: [1100, 1340], angle: 2.75, r: 38, mass: 135000, col: '#29b6a8', glow: '#6fffe9', desc: 'Ice-crusted pelagic planet with deep thermal trenches.' },
    { kind: 'station', dist: [1250, 1450], angle: 4.4, r: 26, mass: 0, col: '#6fffe9', glow: '#4de3ff', desc: 'Forward Relay Cairn. Automated fuel depot and hull repair bay.' },
    { kind: 'derelict', dist: [1320, 1540], angle: 5.7, r: 24, mass: 0, col: '#a3b3cc', glow: '#ffb84d', desc: 'Wrecked plasma freighter. Salvageable fuel cells and navigation logs.' },
    { kind: 'volcanic', dist: [980, 1180], angle: 3.55, r: 32, mass: 110000, col: '#c74242', glow: '#ff7043', desc: 'Obsidian world scarred by magma rivers. High survey value.' },
    { kind: 'monolith', dist: [1440, 1620], angle: 1.95, r: 25, mass: 55000, col: '#ffe073', glow: '#ffe073', desc: 'Ancient Monolith II. Resonates with sub-space harmonics.' },
    { kind: 'comet', dist: [1180, 1420], angle: 0.15, r: 20, mass: 25000, col: '#8be9fd', glow: '#d6f8ff', desc: 'Cryo-comet trailing ionized ice. Harvests clean fuel and cryo-data.' },

    // The Abyssal Rim (6 sites)
    { kind: 'singularity', dist: [1880, 2150], angle: 3.1, r: 44, mass: 480000, col: '#090612', glow: '#b47cff', ring: true, desc: 'Collapsed magnetar remnant. Extreme gravity well—slingshot past its accretion ring for massive data.' },
    { kind: 'ocean', dist: [1850, 2100], angle: 0.7, r: 40, mass: 145000, col: '#5a63e8', glow: '#9da5ff', desc: 'Abyssal twilight world lit only by auroral storms.' },
    { kind: 'gas', dist: [1950, 2240], angle: 4.95, r: 62, mass: 295000, col: '#6d4fa8', glow: '#c69cff', ring: true, desc: 'Violet ice-giant at the edge of charted space. Deep deuterium reserves.' },
    { kind: 'monolith', dist: [2040, 2320], angle: 2.25, r: 26, mass: 60000, col: '#ffe073', glow: '#ffe073', desc: 'Ancient Monolith III. Completes the triangulation of the Abyssal Sanctuary.' },
    { kind: 'derelict', dist: [1760, 1980], angle: 5.85, r: 24, mass: 0, col: '#8e9bb5', glow: '#b47cff', desc: 'Precursor research ark. Contains rare Magneto-Sail schematics.' },
    { kind: 'sanctuary', dist: [2280, 2420], angle: 1.25, r: 36, mass: 90000, col: '#ffe073', glow: '#4de3ff', ring: true, desc: 'The Abyssal Sanctuary—a precursor waygate unlocked by triangulating all 3 Monoliths.' },
  ];

  const usedNames = new Set();
  templates.forEach((tpl, idx) => {
    const dist = tpl.dist[0] + rng() * (tpl.dist[1] - tpl.dist[0]);
    const angle = tpl.angle + (rng() - 0.5) * 0.32;
    const x = Math.cos(angle) * dist;
    const y = Math.sin(angle) * dist;

    let name = `${PREFIXES[(idx * 3 + Math.floor(rng() * 5)) % PREFIXES.length]} ${SUFFIXES[(idx * 2 + Math.floor(rng() * 4)) % SUFFIXES.length]}`;
    while (usedNames.has(name)) {
      name = `${PREFIXES[Math.floor(rng() * PREFIXES.length)]}-${Math.floor(10 + rng() * 89)}`;
    }
    usedNames.add(name);
    if (tpl.kind === 'monolith') name = `Monolith ${['Alpha', 'Vesper', 'Omega'][bodies.filter((b) => b.kind === 'monolith').length]}`;
    if (tpl.kind === 'sanctuary') name = 'Abyssal Sanctuary';
    if (tpl.kind === 'station') name = 'Relay Cairn';

    const zone = getZoneForPos(x, y);
    const baseData = tpl.kind === 'sanctuary' ? 350 : tpl.kind === 'singularity' ? 220 : tpl.kind === 'monolith' ? 140 : tpl.kind === 'derelict' ? 110 : 85;
    bodies.push({
      id: `body-${idx}`,
      name,
      kind: tpl.kind,
      x,
      y,
      radius: tpl.r,
      mass: tpl.mass,
      color: tpl.col,
      glow: tpl.glow,
      ring: Boolean(tpl.ring),
      ringAngle: -0.35 + rng() * 0.7,
      scanned: false,
      surveyed: false,
      skimmedFuel: 0,
      maxSkimFuel: tpl.kind === 'gas' ? 75 : 0,
      zone: zone.id,
      desc: tpl.desc,
      dataReward: Math.round(baseData * zone.multiplier),
      fuelYield: tpl.kind === 'station' ? 100 : tpl.kind === 'comet' ? 50 : tpl.kind === 'derelict' ? 35 : 0,
      seed: Math.floor(rng() * 10000),
    });
  });

  // Procedural nebula clouds for visual depth
  for (let i = 0; i < 24; i++) {
    const d = 550 + rng() * 1950;
    const a = rng() * Math.PI * 2;
    const z = getZoneForPos(Math.cos(a) * d, Math.sin(a) * d);
    nebulae.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: 260 + rng() * 380,
      color: z.id === 'inner' ? 'rgba(40, 150, 235, 0.14)' : z.id === 'shoals' ? 'rgba(235, 145, 55, 0.14)' : 'rgba(140, 88, 245, 0.16)',
    });
  }

  // Asteroid belt clusters in Shoals & Rim
  for (let i = 0; i < 72; i++) {
    const d = (i < 42 ? 960 + rng() * 580 : 1740 + rng() * 640);
    const a = rng() * Math.PI * 2;
    asteroids.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      vx: (rng() - 0.5) * 8,
      vy: (rng() - 0.5) * 8,
      r: 7 + rng() * 14,
      rot: rng() * Math.PI * 2,
      vrot: (rng() - 0.5) * 0.9,
      sides: 6 + Math.floor(rng() * 4),
    });
  }

  // Parallax background stars
  for (let i = 0; i < 950; i++) {
    stars.push({
      x: (rng() - 0.5) * 6400,
      y: (rng() - 0.5) * 6400,
      size: 0.7 + rng() * 1.9,
      depth: 0.12 + rng() * 0.55,
      alpha: 0.35 + rng() * 0.65,
      tint: rng() > 0.82 ? '#ffd28a' : rng() > 0.65 ? '#9be7ff' : '#ffffff',
    });
  }

  return { bodies, nebulae, asteroids, stars };
}
