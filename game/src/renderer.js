// Cinematic orbital space renderer: painted nebulae, diffraction stars, FBM planets with ring shadows, and ISV Almagest

import { predictTrajectory } from './physics.js';
import { isLandable, ZONES } from './world.js';

export function renderSpace(ctx, width, height, state, time) {
  const { ship, world, scans, echoes, particles, popups } = state;
  const camX = ship.x;
  const camY = ship.y;

  // Deep indigo-to-obsidian space backdrop with subtle warm cosmic gradient
  const bgGrad = ctx.createRadialGradient(width * 0.45, height * 0.42, 30, width * 0.5, height * 0.5, Math.max(width, height) * 0.85);
  bgGrad.addColorStop(0, '#131b34');
  bgGrad.addColorStop(0.55, '#0b1022');
  bgGrad.addColorStop(1, '#050812');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Multi-depth parallax starfield + optical diffraction spikes on bright stars
  for (const s of world.stars) {
    const sx = width * 0.5 + (s.x - camX * s.depth);
    const sy = height * 0.5 + (s.y - camY * s.depth);
    if (sx < -12 || sx > width + 12 || sy < -12 || sy > height + 12) continue;
    const twinkle = 0.78 + 0.22 * Math.sin(time * 2.4 + s.x * 0.1);
    ctx.globalAlpha = s.alpha * twinkle;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
    ctx.fill();

    if (s.bright) {
      const len = s.size * 5.2;
      ctx.strokeStyle = s.tint;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(sx - len, sy); ctx.lineTo(sx + len, sy);
      ctx.moveTo(sx, sy - len); ctx.lineTo(sx, sy + len);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(width * 0.5 - camX, height * 0.5 - camY);

  // Volumetric painted nebula clouds
  for (const n of world.nebulae) {
    if (Math.abs(n.x - camX) > width + n.r || Math.abs(n.y - camY) > height + n.r) continue;
    const g = ctx.createRadialGradient(n.x, n.y, n.r * 0.08, n.x, n.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(0.6, n.color.replace(/[\d.]+\)$/, '0.04)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle brass astrolabe cartographic grid & radial spokes
  drawAstrolabeGrid(ctx, camX, camY, width, height);

  // Solar Flare Front sweep when active
  if (world.storm.active) {
    ctx.save();
    const sGrad = ctx.createRadialGradient(0, 0, 120, 0, 0, 1750);
    sGrad.addColorStop(0, 'rgba(255, 138, 52, 0.24)');
    sGrad.addColorStop(0.7, 'rgba(232, 90, 80, 0.12)');
    sGrad.addColorStop(1, 'rgba(232, 90, 80, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 1750, world.storm.angle - world.storm.width * 0.5, world.storm.angle + world.storm.width * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Zone rings with cartographic labels
  for (const z of ZONES) {
    ctx.save();
    ctx.strokeStyle = z.color;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, z.maxDist, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Faint orbital ellipses through major worlds
  ctx.save();
  ctx.strokeStyle = 'rgba(236, 192, 102, 0.08)';
  ctx.lineWidth = 1;
  for (const b of world.bodies) {
    if (b.kind === 'ocean' || b.kind === 'gas' || b.kind === 'volcanic' || b.kind === 'cryo') {
      const r = Math.hypot(b.x, b.y);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Triangulation beams connecting surveyed Obelisks to Gilded Sanctuary
  const surveyedObs = world.bodies.filter((b) => b.kind === 'monolith' && b.surveyed);
  const sanctuary = world.bodies.find((b) => b.kind === 'sanctuary');
  if (surveyedObs.length > 0 && sanctuary) {
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 192, 102, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([8, 10]);
    for (const ob of surveyedObs) {
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y);
      ctx.lineTo(sanctuary.x, sanctuary.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Ship glowing breadcrumb wake
  if (ship.trail.length > 1) {
    for (let i = 1; i < ship.trail.length; i++) {
      const t = i / ship.trail.length;
      ctx.strokeStyle = `rgba(78, 232, 216, ${t * 0.42})`;
      ctx.lineWidth = 1.2 + t * 2.2;
      ctx.beginPath();
      ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
      ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
      ctx.stroke();
    }
  }

  // Curved orbital gravity trajectory ribbon
  const traj = predictTrajectory(ship, world.bodies);
  if (traj.length > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    for (const pt of traj) ctx.lineTo(pt.x, pt.y);
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = ship.slingshot ? 'rgba(86, 227, 159, 0.88)' : 'rgba(236, 192, 102, 0.44)';
    ctx.lineWidth = ship.slingshot ? 2.4 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Trajectory tick nodes
    for (let i = 8; i < traj.length; i += 10) {
      ctx.fillStyle = ship.slingshot ? '#56e39f' : '#ecc066';
      ctx.beginPath();
      ctx.arc(traj[i].x, traj[i].y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Nav target brass reticle
  if (ship.navTarget) {
    ctx.save();
    ctx.strokeStyle = '#4ee8d8';
    ctx.lineWidth = 1.4;
    const rad = 11 + Math.sin(time * 6) * 2;
    ctx.beginPath();
    ctx.arc(ship.navTarget.x, ship.navTarget.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Sunlit faceted asteroids (with crystalline glints)
  for (const ast of world.asteroids) {
    if (Math.abs(ast.x - camX) > width * 0.7 || Math.abs(ast.y - camY) > height * 0.7) continue;
    drawAsteroid(ctx, ast);
  }

  // Celestial bodies
  for (const b of world.bodies) {
    if (Math.abs(b.x - camX) > width + 260 || Math.abs(b.y - camY) > height + 260) continue;
    drawBody(ctx, b, time, state);
  }

  // Pulse scan harmonic waves
  for (const scan of scans) {
    const alpha = Math.max(0, 1 - scan.radius / scan.maxRadius);
    ctx.save();
    const grad = ctx.createRadialGradient(scan.x, scan.y, Math.max(1, scan.radius - 32), scan.x, scan.y, scan.radius);
    grad.addColorStop(0, 'rgba(78, 232, 216, 0)');
    grad.addColorStop(1, `rgba(78, 232, 216, ${alpha * 0.22})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(scan.x, scan.y, scan.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(78, 232, 216, ${alpha * 0.92})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(scan.x, scan.y, scan.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(236, 192, 102, ${alpha * 0.55})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(scan.x, scan.y, Math.max(2, scan.radius - 16), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Target-lock harmonic echo ripples on discovered bodies
  for (const e of echoes) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, e.life);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Engine plasma, RCS & siphon particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Player survey vessel: ISV Almagest
  drawAlmagestShip(ctx, ship, time);

  // Unobstructed slingshot assist telemetry badge
  if (ship.slingshot) {
    ctx.save();
    ctx.font = '700 10.5px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#56e39f';
    ctx.fillText('GRAVITY SLINGSHOT +Δv', ship.x, ship.y - 34);
    ctx.restore();
  }

  // Floating telemetry popups
  for (const pop of popups) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pop.life);
    ctx.font = '700 13px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y - (2.0 - pop.life) * 22);
    ctx.restore();
  }

  ctx.restore();
}

function drawAstrolabeGrid(ctx, camX, camY, width, height) {
  const step = 240;
  const sx = Math.floor((camX - width * 0.6) / step) * step;
  const ex = camX + width * 0.6;
  const sy = Math.floor((camY - height * 0.6) / step) * step;
  const ey = camY + height * 0.6;

  ctx.save();
  ctx.strokeStyle = 'rgba(224, 182, 102, 0.045)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = sx; x <= ex; x += step) { ctx.moveTo(x, sy); ctx.lineTo(x, ey); }
  for (let y = sy; y <= ey; y += step) { ctx.moveTo(sx, y); ctx.lineTo(ex, y); }
  ctx.stroke();
  ctx.restore();
}

function drawAsteroid(ctx, ast) {
  ctx.save();
  ctx.translate(ast.x, ast.y);
  ctx.rotate(ast.rot);
  const g = ctx.createLinearGradient(-ast.r, -ast.r, ast.r, ast.r);
  g.addColorStop(0, ast.crystal ? '#7b98c4' : '#858899');
  g.addColorStop(1, '#292e3d');
  ctx.fillStyle = g;
  ctx.strokeStyle = ast.crystal ? '#4ee8d8' : '#a8aec2';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < ast.sides; i++) {
    const a = (i / ast.sides) * Math.PI * 2;
    const rr = ast.r * (0.76 + ((i * 37) % 5) * 0.07);
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBody(ctx, b, time, state) {
  ctx.save();
  ctx.translate(b.x, b.y);

  // Outer atmospheric glow / solar corona
  const glowR = b.radius * (b.kind === 'star' ? 3.0 : b.kind === 'singularity' ? 2.8 : 1.75);
  const glow = ctx.createRadialGradient(0, 0, b.radius * 0.55, 0, 0, glowR);
  glow.addColorStop(0, b.glow);
  glow.addColorStop(0.55, b.kind === 'star' ? 'rgba(255, 148, 52, 0.25)' : 'rgba(0,0,0,0)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = b.kind === 'star' ? 0.65 : b.kind === 'singularity' ? 0.52 : 0.3;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Singularity relativistic polar jets
  if (b.kind === 'singularity') {
    ctx.save();
    ctx.rotate((b.ringAngle || -0.26) + Math.PI * 0.5);
    const jet = ctx.createLinearGradient(0, -b.radius * 3.8, 0, b.radius * 3.8);
    jet.addColorStop(0, 'rgba(184, 138, 255, 0)');
    jet.addColorStop(0.45, 'rgba(184, 138, 255, 0.38)');
    jet.addColorStop(0.5, 'rgba(255, 224, 150, 0.55)');
    jet.addColorStop(0.55, 'rgba(184, 138, 255, 0.38)');
    jet.addColorStop(1, 'rgba(184, 138, 255, 0)');
    ctx.fillStyle = jet;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, b.radius * 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Gas giant skim corridor
  if (b.kind === 'gas' && b.skimmedFuel < b.maxSkimFuel) {
    ctx.save();
    const skimming = state.ship.skimmingBody === b;
    ctx.strokeStyle = skimming ? '#56e39f' : 'rgba(78, 232, 216, 0.34)';
    ctx.lineWidth = skimming ? 2.5 : 1.2;
    ctx.setLineDash([7, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, b.radius + 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Back half of planetary rings (with cast shadow!)
  if (b.ring) drawRings(ctx, b, true);

  // Body surface / structure
  if (b.texture) {
    ctx.drawImage(b.texture, -b.radius, -b.radius, b.radius * 2, b.radius * 2);

    // Subtle crisp atmospheric rim ring
    if (b.kind === 'ocean' || b.kind === 'gas' || b.kind === 'cryo') {
      ctx.strokeStyle = b.glow;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Star anamorphic lens flare
    if (b.kind === 'star') {
      const flare = ctx.createLinearGradient(-b.radius * 3.4, 0, b.radius * 3.4, 0);
      flare.addColorStop(0, 'rgba(255, 224, 148, 0)');
      flare.addColorStop(0.5, 'rgba(255, 232, 178, 0.34)');
      flare.addColorStop(1, 'rgba(255, 224, 148, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(-b.radius * 3.4, -2.5, b.radius * 6.8, 5);
    }

    // Singularity photon ring
    if (b.kind === 'singularity') {
      ctx.strokeStyle = '#f5d284';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (b.kind === 'station') {
    // Multi-module brass-and-teal rotating orbital anchorage
    ctx.save();
    ctx.rotate(time * 0.32);
    ctx.strokeStyle = '#ecc066';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#4ee8d8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#253552';
    ctx.fillRect(-b.radius, -4, b.radius * 2, 8);
    ctx.fillRect(-4, -b.radius, 8, b.radius * 2);

    // Lit amber habitat windows
    ctx.fillStyle = '#ffe18a';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * b.radius, Math.sin(a) * b.radius, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'monolith' || b.kind === 'sanctuary') {
    // Rotating gilded astrolabe rings + obsidian spire
    ctx.save();
    ctx.rotate(time * 0.55);
    ctx.strokeStyle = b.surveyed ? '#56e39f' : '#ecc066';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 1.15, 0, Math.PI * 1.6);
    ctx.stroke();
    ctx.rotate(-time * 1.1);
    ctx.strokeStyle = '#4ee8d8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, b.radius * 0.82, 0.3, Math.PI * 1.7);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#1b2238';
    ctx.strokeStyle = b.surveyed ? '#56e39f' : '#ecc066';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -b.radius * 0.9);
    ctx.lineTo(b.radius * 0.52, 0);
    ctx.lineTo(0, b.radius * 0.9);
    ctx.lineTo(-b.radius * 0.52, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (b.kind === 'derelict') {
    ctx.save();
    ctx.rotate(0.45);
    ctx.fillStyle = '#33425c';
    ctx.strokeStyle = '#b4c2dc';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-b.radius, -b.radius * 0.36, b.radius * 2, b.radius * 0.72);
    ctx.strokeRect(-b.radius, -b.radius * 0.36, b.radius * 2, b.radius * 0.72);
    // Blinking distress strobe
    if (Math.sin(time * 5) > 0) {
      ctx.fillStyle = '#f29a4b';
      ctx.beginPath();
      ctx.arc(b.radius * 0.55, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Front half of planetary rings
  if (b.ring) drawRings(ctx, b, false);

  // Cartographic Nameplate & Action Tag
  const labelY = b.radius + (b.ring ? 24 : 20);
  ctx.font = '700 11.5px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  if (b.scanned) {
    ctx.fillStyle = b.surveyed ? '#56e39f' : '#f4ebd4';
    ctx.fillText(b.name.toUpperCase(), 0, labelY);
    if (isLandable(b)) {
      ctx.font = '600 9.5px "SF Mono", Menlo, monospace';
      ctx.fillStyle = '#4ee8d8';
      ctx.fillText(b.surveyed ? 'SURFACE CHARTED · [E] LAND ROVER' : 'LANDABLE WORLD · [E] DEPLOY ROVER', 0, labelY + 13);
    } else if (!b.surveyed && b.kind !== 'star' && b.kind !== 'station') {
      ctx.font = '600 9.5px "SF Mono", Menlo, monospace';
      ctx.fillStyle = '#ecc066';
      ctx.fillText(b.kind === 'gas' ? 'GAS GIANT · SKIM CORRIDOR' : 'UNSURVEYED SITE', 0, labelY + 13);
    }
  } else {
    ctx.fillStyle = 'rgba(236, 192, 102, 0.76)';
    ctx.fillText('◇ UNCHARTED SIGNAL', 0, labelY);
  }

  ctx.restore();
}

function drawRings(ctx, b, isBack) {
  ctx.save();
  ctx.rotate(b.ringAngle || -0.25);
  const start = isBack ? Math.PI : 0;
  const end = isBack ? Math.PI * 2 : Math.PI;

  if (b.kind === 'singularity') {
    // Multi-band luminous violet-gold accretion disk
    for (const [rx, ry, lw, col] of [
      [b.radius * 2.35, b.radius * 0.58, 7, 'rgba(184, 138, 255, 0.52)'],
      [b.radius * 1.92, b.radius * 0.45, 5, 'rgba(245, 196, 102, 0.78)'],
      [b.radius * 1.56, b.radius * 0.34, 3, 'rgba(255, 244, 214, 0.9)'],
    ]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, start, end);
      ctx.stroke();
    }
  } else {
    // Outer & inner planetary rings separated by Cassini gap
    const outerCol = b.zone === 'rim' ? 'rgba(204, 178, 255, 0.44)' : 'rgba(244, 216, 168, 0.52)';
    const innerCol = b.zone === 'rim' ? 'rgba(162, 132, 232, 0.38)' : 'rgba(218, 174, 114, 0.44)';

    ctx.strokeStyle = outerCol;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.radius * 2.02, b.radius * 0.52, 0, start, end);
    ctx.stroke();

    ctx.strokeStyle = innerCol;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.radius * 1.58, b.radius * 0.39, 0, start, end);
    ctx.stroke();

    // Subtle cast shadow across back ring opposite sun
    if (isBack) {
      ctx.strokeStyle = 'rgba(4, 7, 16, 0.62)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.ellipse(0, 0, b.radius * 1.82, b.radius * 0.46, 0, Math.PI * 1.32, Math.PI * 1.68);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAlmagestShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  // Twin gimballed ion engine plumes
  if (ship.thrusting > 0) {
    const len = 18 + ship.thrusting * 18 + Math.sin(time * 52) * 3.5;
    for (const ey of [-6.5, 6.5]) {
      const grad = ctx.createLinearGradient(-15, ey, -15 - len, ey);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, '#4ee8d8');
      grad.addColorStop(0.75, 'rgba(236, 192, 102, 0.55)');
      grad.addColorStop(1, 'rgba(78, 232, 216, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-14, ey - 3.6);
      ctx.lineTo(-14 - len, ey);
      ctx.lineTo(-14, ey + 3.6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Swept solar/radiator wings
  ctx.fillStyle = '#1b2f4d';
  ctx.strokeStyle = '#c8a258';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.lineTo(-9, -20);
  ctx.lineTo(-15, -16);
  ctx.lineTo(-8, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(4, 5);
  ctx.lineTo(-9, 20);
  ctx.lineTo(-15, 16);
  ctx.lineTo(-8, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main brushed-ivory & brass survey fuselage
  ctx.fillStyle = '#ebe1c8';
  ctx.strokeStyle = '#ecc066';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(7, -6.5);
  ctx.lineTo(-13, -9.5);
  ctx.lineTo(-16, -4.5);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-16, 4.5);
  ctx.lineTo(-13, 9.5);
  ctx.lineTo(7, 6.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Forward astrolabe sensor spire
  ctx.strokeStyle = '#4ee8d8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(29, 0);
  ctx.stroke();

  // Illuminated teal-emerald bridge canopy
  ctx.fillStyle = '#4ee8d8';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6.2, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Slingshot emerald-gold resonance arc
  if (ship.slingshot) {
    ctx.strokeStyle = 'rgba(86, 227, 159, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 28, -0.85, 0.85);
    ctx.stroke();
  }

  ctx.restore();
}
