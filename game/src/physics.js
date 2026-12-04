// Ship kinematics, orbital gravity wells, trajectory prediction, and atmospheric skimming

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
    if (dist > 780) continue;
    const accel = (G * b.mass) / clampedSq;
    ax += (dx / dist) * accel;
    ay += (dy / dist) * accel;
  }
  return { ax, ay };
}

export function predictTrajectory(ship, bodies, steps = 34, stepDt = 0.11) {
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

export function stepPhysics(state, input, dt, hooks) {
  const { ship, world } = state;
  const { bodies, asteroids } = world;

  // Rotation via A/D or mouse autopilot target
  const turnSpeed = 3.2;
  let thrustInput = 0;

  if (input.left) ship.angle -= turnSpeed * dt;
  if (input.right) ship.angle += turnSpeed * dt;
  if (input.up) thrustInput = 1;
  if (input.down) thrustInput = -0.45;

  // Mouse click-to-steer autopilot when no manual turn keys are pressed
  if (ship.navTarget && !input.left && !input.right && !input.up) {
    const dx = ship.navTarget.x - ship.x;
    const dy = ship.navTarget.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) {
      ship.navTarget = null;
    } else {
      const desired = Math.atan2(dy, dx);
      let diff = desired - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.sign(diff) * Math.min(Math.abs(diff), turnSpeed * 1.3 * dt);
      if (Math.abs(diff) < 0.55 && dist > 55) thrustInput = 0.85;
    }
  }

  // Apply thrust if fuel available
  const boost = input.shift && thrustInput > 0 ? 1.65 : 1.0;
  const efficiency = ship.upgrades.magnetoSail ? 0.72 : 1.0;
  let activeThrust = 0;

  if (thrustInput !== 0 && ship.fuel > 0) {
    const accel = (thrustInput > 0 ? 225 : 120) * boost;
    ship.vx += Math.cos(ship.angle) * accel * Math.sign(thrustInput) * dt;
    ship.vy += Math.sin(ship.angle) * accel * Math.sign(thrustInput) * dt;
    const burnRate = (thrustInput > 0 ? 5.2 : 3.2) * (boost > 1 ? 1.7 : 1) * efficiency;
    ship.fuel = Math.max(0, ship.fuel - burnRate * dt);
    activeThrust = Math.abs(thrustInput) * boost;

    // Emit thruster plasma particles
    if (Math.random() < 0.85) {
      const backAngle = ship.angle + Math.PI + (Math.random() - 0.5) * 0.45;
      const spd = 90 + Math.random() * 110;
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16,
        y: ship.y - Math.sin(ship.angle) * 16,
        vx: ship.vx + Math.cos(backAngle) * spd,
        vy: ship.vy + Math.sin(backAngle) * spd,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        size: boost > 1 ? 4.2 : 3.0,
        color: boost > 1 ? '#4de3ff' : '#ffb84d',
      });
    }
  }
  ship.thrusting = activeThrust;

  // Apply gravity & slight space-drag damping for crisp control
  const grav = computeGravityAt(ship.x, ship.y, bodies);
  ship.vx += grav.ax * dt;
  ship.vy += grav.ay * dt;

  // Subtle orbital assist detection
  const gravMag = Math.hypot(grav.ax, grav.ay);
  const speed = Math.hypot(ship.vx, ship.vy);
  ship.slingshot = gravMag > 26 && speed > 130;

  // Clamp max velocity and apply gentle inertial damping
  const maxSpeed = 360;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.vx *= Math.pow(0.92, dt);
  ship.vy *= Math.pow(0.92, dt);

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft boundary pushback at sector rim
  const distFromCenter = Math.hypot(ship.x, ship.y);
  if (distFromCenter > WORLD_RADIUS) {
    const nx = ship.x / distFromCenter;
    const ny = ship.y / distFromCenter;
    ship.x = nx * WORLD_RADIUS;
    ship.y = ny * WORLD_RADIUS;
    ship.vx -= nx * 60;
    ship.vy -= ny * 60;
  }

  // Record breadcrumb trail
  ship.trailTimer += dt;
  if (ship.trailTimer >= 0.18) {
    ship.trailTimer = 0;
    ship.trail.push({ x: ship.x, y: ship.y });
    if (ship.trail.length > 90) ship.trail.shift();
  }

  // Planet collision, solar heat, and gas giant skimming
  ship.skimmingBody = null;
  for (const b of bodies) {
    const dx = ship.x - b.x;
    const dy = ship.y - b.y;
    const d = Math.hypot(dx, dy);

    if (b.kind === 'gas' && d < b.radius + 54 && d > b.radius + 6 && b.skimmedFuel < b.maxSkimFuel) {
      ship.skimmingBody = b;
      const gain = Math.min(14 * dt, b.maxSkimFuel - b.skimmedFuel, ship.maxFuel - ship.fuel);
      if (gain > 0) {
        ship.fuel += gain;
        b.skimmedFuel += gain;
      }
    }

    if (d < b.radius + 14) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      ship.x = b.x + nx * (b.radius + 15);
      ship.y = b.y + ny * (b.radius + 15);
      ship.vx = nx * 75;
      ship.vy = ny * 75;
      if (b.kind === 'star' || b.kind === 'singularity' || b.kind === 'volcanic') {
        hooks.onDamage(b.kind === 'star' ? 14 : 10, `Grazed ${b.name}`);
      }
    }
  }

  // Asteroid drift and collision
  for (const ast of asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;
    ast.rot += ast.vrot * dt;
    const dx = ship.x - ast.x;
    const dy = ship.y - ast.y;
    const d = Math.hypot(dx, dy);
    if (d < ast.r + 13) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      ship.x = ast.x + nx * (ast.r + 14);
      ship.y = ast.y + ny * (ast.r + 14);
      ship.vx += nx * 85;
      ship.vy += ny * 85;
      hooks.onDamage(7, 'Asteroid impact');
    }
  }

  // Update particles
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
