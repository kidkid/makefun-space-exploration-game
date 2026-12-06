// Orbital gravity integration, thrust & RCS drift kinematics, slingshot detection, and fuel skimming

import { WORLD_RADIUS } from './world.js';

const G = 1.0;

export function computeGravityAt(x, y, bodies) {
  let ax = 0;
  let ay = 0;
  for (const b of bodies) {
    if (!b.mass) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const distSq = dx * dx + dy * dy;
    const minDist = b.radius * 1.15;
    const clampedSq = Math.max(distSq, minDist * minDist);
    const dist = Math.sqrt(clampedSq);
    if (dist > 820) continue;
    const accel = (G * b.mass) / clampedSq;
    ax += (dx / dist) * accel;
    ay += (dy / dist) * accel;
  }
  return { ax, ay };
}

export function predictTrajectory(ship, bodies, steps = 42, stepDt = 0.1) {
  const pts = [];
  let px = ship.x;
  let py = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  for (let i = 0; i < steps; i++) {
    const { ax, ay } = computeGravityAt(px, py, bodies);
    vx += ax * stepDt;
    vy += ay * stepDt;
    px += vx * stepDt;
    py += vy * stepDt;
    pts.push({ x: px, y: py });
  }
  return pts;
}

export function stepSolarStorm(world, ship, dt, hooks) {
  const storm = world.storm;
  storm.angle = (storm.angle + storm.speed * dt) % (Math.PI * 2);
  storm.timer -= dt;
  if (storm.timer <= 0) {
    storm.active = !storm.active;
    storm.timer = storm.active ? 14 : 26;
    if (storm.active) {
      hooks.onLog('Solar Flare Front sweeping sector — seek planetary shadow or steer clear!', 'warn');
    }
  }
  if (!storm.active) {
    ship.inStorm = false;
    return;
  }
  const shipAngle = Math.atan2(ship.y, ship.x);
  let diff = Math.abs(shipAngle - storm.angle);
  if (diff > Math.PI) diff = Math.PI * 2 - diff;
  const dist = Math.hypot(ship.x, ship.y);
  ship.inStorm = diff < storm.width * 0.5 && dist > 180 && dist < 1750;
  if (ship.inStorm) {
    hooks.onDamage(4, 'Solar Flare Ion Squall');
  }
}

export function stepPhysics(state, input, dt, hooks) {
  const { ship, world } = state;
  const { bodies, asteroids } = world;

  stepSolarStorm(world, ship, dt, hooks);

  const turnSpeed = 3.1;
  let thrustInput = 0;
  let turnDir = 0;

  if (input.left) { ship.angle -= turnSpeed * dt; turnDir = -1; }
  if (input.right) { ship.angle += turnSpeed * dt; turnDir = 1; }
  if (input.up) thrustInput = 1;
  if (input.down) thrustInput = -0.45;

  // Click-to-steer autopilot
  if (ship.navTarget && !input.left && !input.right && !input.up) {
    const dx = ship.navTarget.x - ship.x;
    const dy = ship.navTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) {
      ship.navTarget = null;
    } else {
      const desired = Math.atan2(dy, dx);
      let diff = desired - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turnDir = Math.sign(diff);
      ship.angle += turnDir * Math.min(Math.abs(diff), turnSpeed * 1.25 * dt);
      if (Math.abs(diff) < 0.55 && dist > 55) thrustInput = 0.85;
    }
  }

  // Visible lateral RCS thruster puffs when turning
  ship.rcsDir = turnDir;
  if (turnDir !== 0 && Math.random() < 0.7) {
    const sideAngle = ship.angle + (turnDir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    state.particles.push({
      x: ship.x + Math.cos(ship.angle) * 14,
      y: ship.y + Math.sin(ship.angle) * 14,
      vx: ship.vx + Math.cos(sideAngle) * 55,
      vy: ship.vy + Math.sin(sideAngle) * 55,
      life: 0.22,
      maxLife: 0.22,
      size: 2.1,
      color: '#d8f9ff',
    });
  }

  const boost = input.shift && thrustInput > 0 ? 1.65 : 1.0;
  const efficiency = ship.upgrades.magnetoSail ? 0.72 : 1.0;
  let activeThrust = 0;

  if (thrustInput !== 0 && ship.fuel > 0) {
    const accel = (thrustInput > 0 ? 235 : 125) * boost;
    ship.vx += Math.cos(ship.angle) * accel * Math.sign(thrustInput) * dt;
    ship.vy += Math.sin(ship.angle) * accel * Math.sign(thrustInput) * dt;
    const burnRate = (thrustInput > 0 ? 4.8 : 2.9) * (boost > 1 ? 1.65 : 1) * efficiency;
    ship.fuel = Math.max(0, ship.fuel - burnRate * dt);
    activeThrust = Math.abs(thrustInput) * boost;

    // Layered twin ion engine plasma trail
    for (const side of [-6, 6]) {
      if (Math.random() < 0.85) {
        const back = ship.angle + Math.PI + (Math.random() - 0.5) * 0.28;
        const spd = 95 + Math.random() * 115;
        const px = ship.x - Math.cos(ship.angle) * 17 - Math.sin(ship.angle) * side;
        const py = ship.y - Math.sin(ship.angle) * 17 + Math.cos(ship.angle) * side;
        state.particles.push({
          x: px,
          y: py,
          vx: ship.vx + Math.cos(back) * spd,
          vy: ship.vy + Math.sin(back) * spd,
          life: 0.34 + Math.random() * 0.24,
          maxLife: 0.58,
          size: boost > 1 ? 3.8 : 2.8,
          color: boost > 1 ? '#4ee8d8' : '#f2b857',
        });
      }
    }
  }
  ship.thrusting = activeThrust;

  // Orbital gravity
  const grav = computeGravityAt(ship.x, ship.y, bodies);
  ship.vx += grav.ax * dt;
  ship.vy += grav.ay * dt;

  const gravMag = Math.hypot(grav.ax, grav.ay);
  const speed = Math.hypot(ship.vx, ship.vy);
  ship.slingshot = gravMag > 24 && speed > 125;

  const maxSpeed = 375;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.vx *= Math.pow(0.93, dt);
  ship.vy *= Math.pow(0.93, dt);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  const distFromCenter = Math.hypot(ship.x, ship.y);
  if (distFromCenter > WORLD_RADIUS) {
    const nx = ship.x / distFromCenter;
    const ny = ship.y / distFromCenter;
    ship.x = nx * WORLD_RADIUS;
    ship.y = ny * WORLD_RADIUS;
    ship.vx -= nx * 60;
    ship.vy -= ny * 60;
  }

  ship.trailTimer += dt;
  if (ship.trailTimer >= 0.14) {
    ship.trailTimer = 0;
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 105) ship.trail.shift();
  }

  // Body collision & atmospheric gas skimming
  ship.skimmingBody = null;
  for (const b of bodies) {
    const dx = ship.x - b.x;
    const dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);

    if (b.kind === 'gas' && d < b.radius + 58 && d > b.radius + 8 && b.skimmedFuel < b.maxSkimFuel) {
      ship.skimmingBody = b;
      const gain = Math.min(16 * dt, b.maxSkimFuel - b.skimmedFuel, ship.maxFuel - ship.fuel);
      if (gain > 0) {
        ship.fuel += gain;
        b.skimmedFuel += gain;
        // Visible hydrogen siphon sparks flowing into ship
        if (Math.random() < 0.75) {
          const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.4;
          state.particles.push({
            x: b.x + Math.cos(ang) * (b.radius + 8),
            y: b.y + Math.sin(ang) * (b.radius + 8),
            vx: (ship.x - (b.x + Math.cos(ang) * (b.radius + 8))) * 3.5,
            vy: (ship.y - (b.y + Math.sin(ang) * (b.radius + 8))) * 3.5,
            life: 0.35,
            maxLife: 0.35,
            size: 2.8,
            color: '#56e39f',
          });
        }
      }
    }

    if (d < b.radius + 16) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      ship.x = b.x + nx * (b.radius + 17);
      ship.y = b.y + ny * (b.radius + 17);
      ship.vx = nx * 78;
      ship.vy = ny * 78;
      if (b.kind === 'star' || b.kind === 'singularity' || b.kind === 'volcanic') {
        hooks.onDamage(b.kind === 'star' ? 14 : 9, `Grazed ${b.name}`);
      }
    }
  }

  // Asteroids
  for (const ast of asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rot += ast.vrot * dt;
    const dx = ship.x - ast.x;
    const dy = ship.y - ast.y;
    const d = Math.hypot(dx, dy);
    if (d < ast.r + 14) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      ship.x = ast.x + nx * (ast.r + 15);
      ship.y = ast.y + ny * (ast.r + 15);
      ship.vx += nx * 85;
      ship.vy += ny * 85;
      hooks.onDamage(6, 'Asteroid impact');
    }
  }

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
