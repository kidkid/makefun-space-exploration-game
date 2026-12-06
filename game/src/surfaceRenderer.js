// Cinematic planetary surface renderer: contoured terrain, ruins, volumetric rover headlights, and seismic pings

import { SURFACE_H, SURFACE_W } from './surface.js';

export function renderSurface(ctx, width, height, state, time) {
  const surf = state.surface;
  const { rover, lander, sites, motes, pings, sparks, biome, terrainCanvas } = surf;

  // Clamp camera inside surface map
  const camX = Math.max(width * 0.5, Math.min(SURFACE_W - width * 0.5, rover.x));
  const camY = Math.max(height * 0.5, Math.min(SURFACE_H - height * 0.5, rover.y));

  ctx.fillStyle = '#090b12';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(Math.round(width * 0.5 - camX), Math.round(height * 0.5 - camY));

  // Baked high-craft heightmap terrain
  ctx.drawImage(terrainCanvas, 0, 0, SURFACE_W, SURFACE_H);

  // Subtle brass survey grid overlaid on terrain
  ctx.strokeStyle = 'rgba(236, 192, 102, 0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= SURFACE_W; x += 160) {
    ctx.moveTo(x, 0); ctx.lineTo(x, SURFACE_H);
  }
  for (let y = 0; y <= SURFACE_H; y += 160) {
    ctx.moveTo(0, y); ctx.lineTo(SURFACE_W, y);
  }
  ctx.stroke();

  // Persistent dual tire tracks in regolith dust
  if (rover.tracks.length > 1) {
    ctx.strokeStyle = 'rgba(18, 12, 10, 0.48)';
    ctx.lineWidth = 3;
    for (const side of [-8, 8]) {
      ctx.beginPath();
      for (let i = 0; i < rover.tracks.length; i++) {
        const t = rover.tracks[i];
        const tx = t.x - Math.sin(t.angle) * side;
        const ty = t.y + Math.cos(t.angle) * side;
        if (i === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
    }
  }

  // Descent Lander pad & recharge perimeter
  drawLander(ctx, lander, time);

  // Excavatable crystals & precursor vaults
  for (const s of sites) {
    drawSurfaceSite(ctx, s, time, rover);
  }

  // Seismic ground-scan waves
  for (const p of pings) {
    const alpha = Math.max(0, 1 - p.r / p.maxR);
    ctx.save();
    ctx.strokeStyle = `rgba(236, 192, 102, ${alpha * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(78, 232, 216, ${alpha * 0.45})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(2, p.r - 14), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Volumetric dual headlight cones cast ahead of the rover
  drawRoverHeadlights(ctx, rover);

  // 6-wheeled articulated Rover Mule-IV
  drawRover(ctx, rover, time);

  // Excavation sparks
  for (const sp of sparks) {
    ctx.globalAlpha = Math.max(0, sp.life / 0.55);
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Drifting atmospheric ash / snow / mist motes
  ctx.fillStyle = biome === 'volcanic' ? '#ffb36b' : biome === 'cryo' ? '#e8faff' : '#7ef5e2';
  for (const m of motes) {
    ctx.globalAlpha = m.alpha;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Warm atmospheric edge vignette matching planetary biome
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.25, width * 0.5, height * 0.5, width * 0.68);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, biome === 'volcanic' ? 'rgba(32, 10, 6, 0.52)' : 'rgba(6, 14, 24, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

function drawLander(ctx, lander, time) {
  ctx.save();
  ctx.translate(lander.x, lander.y);

  // Recharge halo
  ctx.strokeStyle = 'rgba(78, 232, 216, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cast shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(8, 10, 32, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4 landing struts
  ctx.strokeStyle = '#c8a66a';
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5 + Math.PI * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 32, Math.sin(a) * 32);
    ctx.stroke();
    ctx.fillStyle = '#ecc066';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 32, Math.sin(a) * 32, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Octagonal lander hull
  ctx.fillStyle = '#263147';
  ctx.strokeStyle = '#ecc066';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Blinking orbital return beacon
  const pulse = 0.55 + 0.45 * Math.sin(time * 5);
  ctx.fillStyle = `rgba(78, 232, 216, ${pulse})`;
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 10px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ebd4';
  ctx.fillText('DESCENT LANDER · RECHARGE', 0, 48);
  ctx.restore();
}

function drawSurfaceSite(ctx, s, time, rover) {
  ctx.save();
  ctx.translate(s.x, s.y);

  if (s.collected) {
    ctx.strokeStyle = 'rgba(86, 227, 159, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 9.5px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(86, 227, 159, 0.8)';
    ctx.fillText('EXTRACTED', 0, 24);
    ctx.restore();
    return;
  }

  if (!s.revealed) {
    const pulse = 0.35 + 0.35 * Math.sin(time * 3 + s.x);
    ctx.strokeStyle = `rgba(236, 192, 102, ${pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 9.5px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244, 235, 212, 0.65)';
    ctx.fillText('? SUBSURFACE SIGNAL', 0, 28);
    ctx.restore();
    return;
  }

  const col = s.kind === 'relic' ? '#ecc066' : '#4ee8d8';
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 38);
  glow.addColorStop(0, s.kind === 'relic' ? 'rgba(236, 192, 102, 0.55)' : 'rgba(78, 232, 216, 0.5)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();

  if (s.kind === 'relic') {
    // Ancient stone-and-brass ring monument
    ctx.strokeStyle = '#ecc066';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#20263b';
    ctx.beginPath();
    ctx.moveTo(0, -14); ctx.lineTo(11, 0); ctx.lineTo(0, 14); ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Crystalline outcrop cluster
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (const [ox, oy, ang, len] of [[-5, 2, -0.5, 16], [4, -3, 0.4, 18], [0, 5, 1.1, 13]]) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, -len); ctx.lineTo(5, 0); ctx.lineTo(0, 5); ctx.lineTo(-5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  const near = Math.hypot(rover.x - s.x, rover.y - s.y) < 92;
  ctx.font = '700 10.5px "SF Mono", Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ebd4';
  ctx.fillText(s.name, 0, 30);
  if (near) {
    ctx.fillStyle = '#56e39f';
    ctx.fillText('[E] EXCAVATE CORE', 0, 44);
  }
  ctx.restore();
}

function drawRoverHeadlights(ctx, rover) {
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);
  const grad = ctx.createRadialGradient(14, 0, 4, 96, 0, 145);
  grad.addColorStop(0, 'rgba(255, 238, 188, 0.36)');
  grad.addColorStop(1, 'rgba(255, 238, 188, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(12, -7);
  ctx.lineTo(175, -56);
  ctx.lineTo(175, 56);
  ctx.lineTo(12, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRover(ctx, rover, time) {
  ctx.save();
  ctx.translate(rover.x, rover.y);
  ctx.rotate(rover.angle);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(-15, -10, 32, 24);

  // 6 articulated rover wheels
  ctx.fillStyle = '#181c24';
  ctx.strokeStyle = '#9aa4b8';
  ctx.lineWidth = 1;
  for (const wx of [-12, 0, 12]) {
    for (const wy of [-12, 8]) {
      ctx.fillRect(wx - 4, wy, 8, 4.5);
      ctx.strokeRect(wx - 4, wy, 8, 4.5);
    }
  }

  // Main chassis (ivory & brass survey hull)
  ctx.fillStyle = '#e8dcc0';
  ctx.strokeStyle = '#b9893e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(17, -6);
  ctx.lineTo(17, 6);
  ctx.lineTo(-14, 9);
  ctx.lineTo(-16, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Solar panel deck & teal sensor mast
  ctx.fillStyle = '#1c3554';
  ctx.fillRect(-11, -5, 13, 10);
  ctx.fillStyle = '#4ee8d8';
  ctx.beginPath();
  ctx.arc(8, 0, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Rotating scanner dish arm
  ctx.save();
  ctx.translate(-3, 0);
  ctx.rotate(time * 2.2);
  ctx.strokeStyle = '#ecc066';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, 0); ctx.lineTo(5, 0);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
