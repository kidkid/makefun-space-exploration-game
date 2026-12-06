// Pulse scanner waves, harmonic echoes, orbital surveys, upgrades, and fuel-range route math

export const UPGRADES = [
  {
    id: 'interferometer',
    name: 'Long-Range Interferometer',
    cost: 120,
    desc: 'Doubles Pulse Scanner reach (980 km) and unlocks deep-rim echo lock.',
  },
  {
    id: 'magnetoSail',
    name: 'Magneto-Plasma Sail',
    cost: 160,
    desc: 'Cuts thruster fuel burn by 28% and widens your Astrolabe fuel range.',
  },
  {
    id: 'thermalTreads',
    name: 'Rover Thermal Treads & Drill',
    cost: 140,
    desc: 'Boosts surface Rover speed, battery efficiency, and core extraction yield (+40%).',
  },
  {
    id: 'hullPlating',
    name: 'Gilded Alloy Hull Refit',
    cost: 150,
    desc: 'Raises max Hull integrity to 140% and immediately patches +40% hull.',
  },
];

export function estimateFuelRange(ship) {
  const kmPerTon = ship.upgrades.magnetoSail ? 10.6 : 7.8;
  return Math.round(ship.fuel * kmPerTon);
}

export function estimateRouteFuel(ship, x1, y1, x2, y2) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const kmPerTon = ship.upgrades.magnetoSail ? 10.6 : 7.8;
  return Math.max(4, Math.round(dist / kmPerTon));
}

export function triggerPulseScan(state, audio) {
  if (state.scanCooldown > 0) return false;
  const maxRadius = state.ship.upgrades.interferometer ? 980 : 580;
  state.scans.push({
    x: state.ship.x,
    y: state.ship.y,
    radius: 20,
    maxRadius,
    speed: 650,
    hitIds: new Set(),
  });
  state.scanCooldown = 1.2;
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
        state.echoes.push({ x: b.x, y: b.y, r: b.radius + 8, maxR: b.radius + 68, life: 1.0, color: b.glow || '#4ee8d8' });
        if (!b.scanned) {
          b.scanned = true;
          state.data += 30;
          hooks.onScanReveal(b);
        }
      }
    }

    if (scan.radius >= scan.maxRadius) {
      state.scans.splice(i, 1);
    }
  }

  for (let i = state.echoes.length - 1; i >= 0; i--) {
    const e = state.echoes[i];
    e.r += 58 * dt;
    e.life -= dt * 1.1;
    if (e.life <= 0) state.echoes.splice(i, 1);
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
  if (clearance > 145) return false;

  if (body.kind === 'station') {
    const fuelAdded = Math.round(state.ship.maxFuel - state.ship.fuel);
    const hullAdded = Math.round(state.ship.maxHull - state.ship.hull);
    state.ship.fuel = state.ship.maxFuel;
    state.ship.hull = state.ship.maxHull;
    hooks.onLog(`Docked at ${body.name}: +${fuelAdded}t Fuel, +${hullAdded}% Hull`, 'fuel');
    hooks.onBanner('DOCKING COMPLETE', body.name.toUpperCase(), `Reserves restored (+${fuelAdded}t Fuel · +${hullAdded}% Hull)`);
    return true;
  }

  if (body.kind === 'sanctuary' && state.monoliths < 3) {
    hooks.onLog(`Gilded Sanctuary sealed — triangulate all 3 Obelisks first (${state.monoliths}/3).`, 'warn');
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
    hooks.onBanner(
      `OBELISK TRIANGULATED [${state.monoliths}/3]`,
      body.name.toUpperCase(),
      state.monoliths === 3 ? 'Sanctuary coordinates unlocked on Star Chart!' : 'Harmonic vector plotted toward the Abyssal Rim.'
    );
  } else if (body.kind === 'sanctuary') {
    hooks.onVictory(body);
  } else {
    const fuelMsg = body.fuelYield > 0 ? `, +${body.fuelYield}t Fuel` : '';
    hooks.onLog(`Charted ${body.name} (+${body.dataReward} Data${fuelMsg})`, body.fuelYield > 0 ? 'fuel' : 'normal');
    hooks.onBanner('ORBITAL SURVEY COMPLETE', body.name.toUpperCase(), `+${body.dataReward} Survey Data${fuelMsg}`);
  }

  state.popups.push({
    x: body.x,
    y: body.y - body.radius - 18,
    text: `+${body.dataReward} DATA`,
    life: 2.0,
    color: body.kind === 'monolith' || body.kind === 'sanctuary' ? '#ecc066' : '#4ee8d8',
  });
  return true;
}
