// Pulse scanner, planetary survey/docking, and ship engineering upgrades

export const UPGRADES = [
  {
    id: 'interferometer',
    name: 'Long-Range Interferometer',
    cost: 120,
    desc: 'Doubles Pulse Scanner radius and reveals distant anomalies.',
  },
  {
    id: 'magnetoSail',
    name: 'Magneto-Plasma Sail',
    cost: 160,
    desc: 'Reduces thruster fuel consumption by 28%.',
  },
  {
    id: 'hullPlating',
    name: 'Titanium Hull Refit',
    cost: 140,
    desc: 'Expands max Hull integrity to 140% and repairs 40% immediately.',
  },
];

export function triggerPulseScan(state, audio) {
  if (state.scanCooldown > 0) return false;
  const maxRadius = state.ship.upgrades.interferometer ? 980 : 540;
  state.scans.push({
    x: state.ship.x,
    y: state.ship.y,
    radius: 18,
    maxRadius,
    speed: 620,
    hitIds: new Set(),
  });
  state.scanCooldown = 1.25;
  audio.playPulseScan();
  return true;
}

export function stepScans(state, dt, hooks) {
  if (state.scanCooldown > 0) state.scanCooldown = Math.max(0, state.scanCooldown - dt);

  for (let i = state.scans.length - 1; i >= 0; i--) {
    const scan = state.scans[i];
    scan.radius += scan.speed * dt;

    for (const b of state.world.bodies) {
      if (scan.hitIds.has(b.id)) continue;
      const d = Math.hypot(b.x - scan.x, b.y - scan.y);
      if (d <= scan.radius) {
        scan.hitIds.add(b.id);
        if (!b.scanned) {
          b.scanned = true;
          state.data += 25;
          hooks.onScanReveal(b);
        }
      }
    }

    if (scan.radius >= scan.maxRadius) {
      state.scans.splice(i, 1);
    }
  }
}

export function getNearestBody(ship, bodies) {
  let best = null;
  let bestDist = Infinity;
  for (const b of bodies) {
    const d = Math.hypot(b.x - ship.x, b.y - ship.y) - b.radius;
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return { body: best, clearance: bestDist };
}

export function performSurvey(state, body, hooks) {
  if (!body) return false;
  const clearance = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
  if (clearance > 130) return false;

  if (body.kind === 'station') {
    const fuelAdded = Math.round(state.ship.maxFuel - state.ship.fuel);
    const hullAdded = Math.round(state.ship.maxHull - state.ship.hull);
    state.ship.fuel = state.ship.maxFuel;
    state.ship.hull = state.ship.maxHull;
    hooks.onLog(`Docked at ${body.name}: +${fuelAdded}t Fuel, +${hullAdded}% Hull`, 'fuel');
    return true;
  }

  if (body.kind === 'sanctuary' && state.monoliths < 3) {
    hooks.onLog(`Sanctuary sealed — triangulate all 3 Monoliths first (${state.monoliths}/3).`, 'warn');
    return false;
  }

  if (body.surveyed) return false;
  body.scanned = true;
  body.surveyed = true;
  state.charted += 1;
  state.data += body.dataReward;

  if (body.fuelYield > 0) {
    state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + body.fuelYield);
  }
  if (body.kind === 'monolith') {
    state.monoliths += 1;
    hooks.onLog(`Triangulated ${body.name} (+${body.dataReward} Data) [${state.monoliths}/3]`, 'relic');
  } else if (body.kind === 'sanctuary') {
    hooks.onVictory(body);
  } else {
    const fuelMsg = body.fuelYield > 0 ? `, +${body.fuelYield}t Fuel` : '';
    hooks.onLog(`Surveyed ${body.name} (+${body.dataReward} Data${fuelMsg})`, body.fuelYield > 0 ? 'fuel' : 'normal');
  }

  state.popups.push({
    x: body.x,
    y: body.y - body.radius - 16,
    text: `+${body.dataReward} DATA`,
    life: 1.8,
    color: body.kind === 'monolith' || body.kind === 'sanctuary' ? '#ffe073' : '#4de3ff',
  });
  return true;
}
