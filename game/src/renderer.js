// 2D Canvas renderer: parallax space, shaded planets, ship silhouette, trajectory arc, and scan waves

import { predictTrajectory } from './physics.js';
import { ZONES } from './world.js';

export function renderSpace(ctx, width, height, state, time) {
  const { ship, world, scans, particles, popups } = state;
  const camX = ship.x;
  const camY = ship.y;

  // Deep space backdrop
  const bgGrad = ctx.createRadialGradient(width * 0.5, height * 0.5, 40, width * 0.5, height * 0.5, Math.max(width, height));
  bgGrad.addColorStop(0, '#0a1328');
  bgGrad.addColorStop(1, '#03060f');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Parallax stars
  for (const s of world.stars) {
    const sx = width * 0.5 + (s.x - camX * s.depth);
    const sy = height * 0.5 + (s.y - camY * s.depth);
    if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
    ctx.globalAlpha = s.alpha * (0.8 + 0.2 * Math.sin(time * 2 + s.x));
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(width * 0.5 - camX, height * 0.5 - camY);

  // Subtle cartographic grid
  drawCartographicGrid(ctx, camX, camY, width, height);

  // Zone rings
  for (const z of ZONES) {
    ctx.save();
    ctx.strokeStyle = z.color;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, z.maxDist, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Nebulae
  for (const n of world.nebulae) {
    if (Math.abs(n.x - camX) > width + n.r || Math.abs(n.y - camY) > height + n.r) continue;
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ship breadcrumb trail
  if (ship.trail.length > 1) {
    ctx.beginPath();
    for (let i = 0; i < ship.trail.length; i++) {
      const pt = ship.trail[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(77, 227, 255, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Predicted orbital gravity trajectory arc
  const traj = predictTrajectory(ship, world.bodies);
  if (traj.length > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    for (const pt of traj) ctx.lineTo(pt.x, pt.y);
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = ship.slingshot ? 'rgba(68, 229, 160, 0.7)' : 'rgba(142, 164, 200, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Nav target reticle
  if (ship.navTarget) {
    ctx.save();
    ctx.strokeStyle = 'rgba(77, 227, 255, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ship.navTarget.x, ship.navTarget.y, 10 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Asteroids
  for (const ast of world.asteroids) {
    if (Math.abs(ast.x - camX) > width || Math.abs(ast.y - camY) > height) continue;
    ctx.save();
    ctx.translate(ast.x, ast.y);
    ctx.rotate(ast.rot);
    ctx.fillStyle = '#5a6375';
    ctx.strokeStyle = '#8b95a8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < ast.sides; i++) {
      const a = (i / ast.sides) * Math.PI * 2;
      const rr = ast.r * (0.78 + ((i * 37) % 5) * 0.07);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Celestial bodies
  for (const b of world.bodies) {
    if (Math.abs(b.x - camX) > width + 220 || Math.abs(b.y - camY) > height + 220) continue;
    drawBody(ctx, b, time, state);
  }

  // Pulse scan waves
  for (const scan of scans) {
    const alpha = Math.max(0, 1 - scan.radius / scan.maxRadius);
    ctx.save();
    ctx.strokeStyle = `rgba(77, 227, 255, ${alpha * 0.85})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(scan.x, scan.y, scan.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 224, 115, ${alpha * 0.3})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(scan.x, scan.y, Math.max(1, scan.radius - 14), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Thruster & spark particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Player ship: ISV Vespera
  drawShip(ctx, ship, time);

  // Floating discovery popups
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pop.life);
    ctx.font = '700 13px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y - (1.8 - pop.life) * 24);
    ctx.restore();
  }

  ctx.restore();
}

function drawCartographicGrid(ctx, camX, camY, width, height) {
  const step = 220;
  const startX = Math.floor((camX - width * 0.6) / step) * step;
  const endX = camX + width * 0.6;
  const startY = Math.floor((camY - height * 0.6) / step) * step;
  const endY = camY + height * 0.6;

  ctx.save();
  ctx.strokeStyle = 'rgba(112, 185, 255, 0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = startX; x <= endX; x += step) {
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
  }
  for (let y = startY; y <= endY; y += step) {
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, b, time, state) {
  ctx.save();
  ctx.translate(b.x, b.y);

  // Outer atmosphere / corona glow
  const glowR = b.radius * (b.kind === 'star' ? 2.4 : 1.7);
  const glow = ctx.createRadialGradient(0, 0, b.radius * 0.4, 0, 0, glowR);
  glow.addColorStop(0, b.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = b.kind === 'star' ? 0.55 : 0.25;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Gas giant skim corridor indicator
  if (b.kind === 'gas' && b.skimmedFuel < b.maxSkimFuel) {
    ctx.save();
    ctx.strokeStyle = state.ship.skimmingBody === b ? '#44e5a0' : 'rgba(77, 227, 255, 0.35)';
    ctx.lineWidth = state.ship.skimmingBody === b ? 2.4 : 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Planetary back ring
  if (b.ring) {
    drawRingHalf(ctx, b, true);
  }

  // Body sphere / structure
  if (b.kind === 'station') {
    ctx.strokeStyle = '#6fffe9';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(time * 0.45);
    ctx.fillStyle = '#19354d';
    ctx.fillRect(-b.radius * 0.55, -5, b.radius * 1.1, 10);
    ctx.fillRect(-5, -b.radius * 0.55, 10, b.radius * 1.1);
  } else if (b.kind === 'monolith') {
    ctx.rotate(Math.sin(time + b.seed) * 0.08);
    ctx.fillStyle = '#1b2238';
    ctx.strokeStyle = b.surveyed ? '#44e5a0' : '#ffe073';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -b.radius);
    ctx.lineTo(b.radius * 0.62, 0);
    ctx.lineTo(0, b.radius);
    ctx.lineTo(-b.radius * 0.62, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (b.kind === 'derelict') {
    ctx.rotate(0.4);
    ctx.fillStyle = '#334059';
    ctx.strokeStyle = '#8ea4c8';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-b.radius * 0.8, -b.radius * 0.35, b.radius * 1.6, b.radius * 0.7);
    ctx.strokeRect(-b.radius * 0.8, -b.radius * 0.35, b.radius * 1.6, b.radius * 0.7);
  } else {
    // Shaded planet / star / singularity
    const lightAngle = Math.atan2(-b.y, -b.x);
    const lx = Math.cos(lightAngle) * b.radius * 0.38;
    const ly = Math.sin(lightAngle) * b.radius * 0.38;
    const bodyGrad = ctx.createRadialGradient(lx, ly, b.radius * 0.12, 0, 0, b.radius);
    bodyGrad.addColorStop(0, b.kind === 'singularity' ? '#1c0f38' : b.glow);
    bodyGrad.addColorStop(0.55, b.color);
    bodyGrad.addColorStop(1, b.kind === 'star' ? '#ff8a24' : '#060a17');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();

    // Subtle gas bands or ocean highlights
    if (b.kind === 'gas') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      for (let row = -2; row <= 2; row++) {
        ctx.fillRect(-b.radius, row * b.radius * 0.28, b.radius * 2, b.radius * 0.11);
      }
      ctx.restore();
    }
  }

  // Planetary front ring
  if (b.ring) {
    drawRingHalf(ctx, b, false);
  }

  // Label & scan status
  ctx.font = '600 11px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  if (b.scanned) {
    ctx.fillStyle = b.surveyed ? '#44e5a0' : '#e6f0ff';
    ctx.fillText(b.name, 0, b.radius + 18);
    if (!b.surveyed && b.kind !== 'star' && b.kind !== 'station') {
      ctx.font = '500 9px "SF Mono", Menlo, monospace';
      ctx.fillStyle = '#ffb84d';
      ctx.fillText('UNSURVEYED', 0, b.radius + 30);
    }
  } else {
    ctx.fillStyle = 'rgba(142, 164, 200, 0.65)';
    ctx.fillText('? UNKNOWN SIGNAL', 0, b.radius + 18);
  }

  ctx.restore();
}

function drawRingHalf(ctx, b, isBack) {
  ctx.save();
  ctx.rotate(b.ringAngle || -0.3);
  ctx.strokeStyle = b.kind === 'singularity' ? 'rgba(180, 124, 255, 0.7)' : 'rgba(255, 222, 173, 0.45)';
  ctx.lineWidth = b.kind === 'singularity' ? 4 : 6;
  ctx.beginPath();
  ctx.ellipse(0, 0, b.radius * 1.85, b.radius * 0.46, 0, isBack ? Math.PI : 0, isBack ? Math.PI * 2 : Math.PI);
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Main thruster flame
  if (ship.thrusting > 0) {
    const flameLen = 12 + ship.thrusting * 14 + Math.sin(time * 45) * 3;
    const grad = ctx.createLinearGradient(-12, 0, -12 - flameLen, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, '#4de3ff');
    grad.addColorStop(1, 'rgba(77, 227, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-11 - flameLen, 0);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Twin engine nacelles
  ctx.fillStyle = '#1e3254';
  ctx.strokeStyle = '#6fb8ff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -12);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-13, -3);
  ctx.lineTo(-13, 3);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit canopy
  ctx.fillStyle = '#4de3ff';
  ctx.beginPath();
  ctx.ellipse(4, 0, 5.5, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Slingshot halo
  if (ship.slingshot) {
    ctx.strokeStyle = 'rgba(68, 229, 160, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, -0.9, 0.9);
    ctx.stroke();
  }

  ctx.restore();
}
