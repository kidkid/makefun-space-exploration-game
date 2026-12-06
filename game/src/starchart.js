// Full-sector interactive Astrolabe Star Chart with fuel-range ring and route planner

import { estimateFuelRange, estimateRouteFuel, UPGRADES } from './scanner.js';
import { WORLD_RADIUS, ZONES } from './world.js';

export function renderStarChart(ctx, width, height, state) {
  const { ship, world, plottedRoute } = state;

  // Dimmed backdrop over live space canvas
  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 22, 0.84)';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.5;
  const cy = height * 0.55;
  const mapR = Math.min(width * 0.28, height * 0.33);
  const scale = mapR / WORLD_RADIUS;

  // Outer brass astrolabe bezel & compass degree ticks
  ctx.strokeStyle = 'rgba(236, 192, 102, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, mapR + 16, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(236, 192, 102, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, mapR + 5, 0, Math.PI * 2);
  ctx.stroke();

  for (let deg = 0; deg < 360; deg += 15) {
    const a = (deg * Math.PI) / 180;
    const major = deg % 45 === 0;
    const r0 = mapR + (major ? 5 : 10);
    const r1 = mapR + 16;
    ctx.strokeStyle = major ? 'rgba(236, 192, 102, 0.72)' : 'rgba(236, 192, 102, 0.3)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();

    if (major) {
      ctx.font = '700 9.5px "SF Mono", Menlo, monospace';
      ctx.fillStyle = 'rgba(236, 192, 102, 0.85)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${String(deg).padStart(3, '0')}°`, cx + Math.cos(a) * (mapR + 28), cy + Math.sin(a) * (mapR + 28));
    }
  }

  // Title header & installed refits strip cleanly above the dial
  ctx.font = '700 18px "Iowan Old Style", Georgia, serif';
  ctx.fillStyle = '#ecc066';
  ctx.textAlign = 'center';
  ctx.fillText('ASTROLABE SECTOR CHART & ROUTE PLANNER', cx, 26);
  ctx.font = '600 10px "SF Mono", Menlo, monospace';
  ctx.fillStyle = '#a4adc4';
  ctx.fillText('CLICK ANY CHARTED SITE TO PLOT FUEL ROUTE · PRESS TAB TO CLOSE', cx, 44);
  const installed = UPGRADES.filter((u) => ship.upgrades[u.id]).map((u) => u.name);
  ctx.font = '700 9.5px "SF Mono", Menlo, monospace';
  ctx.fillStyle = '#4ee8d8';
  ctx.fillText(
    installed.length > 0 ? `ACTIVE REFITS: ${installed.join(' · ')}` : 'ACTIVE REFITS: STANDARD SURVEY RIG (PRESS U TO UPGRADE)',
    cx,
    62
  );

  // Concentric Zone rings & labels
  for (const z of ZONES) {
    const zr = z.maxDist * scale;
    ctx.strokeStyle = z.color;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, zr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.78;
    ctx.font = '700 9px "SF Mono", Menlo, monospace';
    ctx.fillStyle = z.color;
    ctx.textAlign = 'center';
    ctx.fillText(`${z.name} (${z.multiplier}×)`, cx, cy - zr + 11);
  }
  ctx.globalAlpha = 1;

  // Solar Storm Front wedge
  ctx.save();
  ctx.fillStyle = world.storm.active ? 'rgba(232, 90, 80, 0.22)' : 'rgba(242, 154, 75, 0.1)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 1750 * scale, world.storm.angle - world.storm.width * 0.5, world.storm.angle + world.storm.width * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Live Dashed Fuel-Range Circle around ISV Almagest
  const sx = cx + ship.x * scale;
  const sy = cy + ship.y * scale;
  const fuelRangeWorld = estimateFuelRange(ship);
  const fuelRangePx = Math.min(mapR * 1.15, fuelRangeWorld * scale);

  ctx.save();
  ctx.strokeStyle = 'rgba(236, 192, 102, 0.85)';
  ctx.fillStyle = 'rgba(236, 192, 102, 0.05)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.arc(sx, sy, fuelRangePx, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = '700 9.5px "SF Mono", Menlo, monospace';
  ctx.fillStyle = '#ecc066';
  ctx.textAlign = 'left';
  ctx.fillText(`FUEL RANGE: ${fuelRangeWorld} km`, sx + fuelRangePx * 0.55, sy - fuelRangePx * 0.65);
  ctx.restore();

  // Golden Obelisk Triangulation Triangle
  const obs = world.bodies.filter((b) => b.kind === 'monolith' && b.surveyed);
  const sanctuary = world.bodies.find((b) => b.kind === 'sanctuary');
  if (obs.length >= 2 && sanctuary) {
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 192, 102, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 5]);
    for (const o of obs) {
      ctx.beginPath();
      ctx.moveTo(cx + o.x * scale, cy + o.y * scale);
      ctx.lineTo(cx + sanctuary.x * scale, cy + sanctuary.y * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Plotted Route legs with fuel cost callouts
  if (plottedRoute && plottedRoute.length > 0) {
    let prevX = ship.x;
    let prevY = ship.y;
    let totalFuel = 0;
    ctx.save();
    for (const target of plottedRoute) {
      const x1 = cx + prevX * scale;
      const y1 = cy + prevY * scale;
      const x2 = cx + target.x * scale;
      const y2 = cy + target.y * scale;
      const legFuel = estimateRouteFuel(ship, prevX, prevY, target.x, target.y);
      totalFuel += legFuel;

      ctx.strokeStyle = totalFuel <= ship.fuel ? '#4ee8d8' : '#e85a50';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      ctx.fillStyle = 'rgba(10, 14, 26, 0.92)';
      ctx.fillRect(mx - 34, my - 10, 68, 17);
      ctx.strokeStyle = totalFuel <= ship.fuel ? '#4ee8d8' : '#e85a50';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx - 34, my - 10, 68, 17);
      ctx.font = '700 9.5px "SF Mono", Menlo, monospace';
      ctx.fillStyle = totalFuel <= ship.fuel ? '#4ee8d8' : '#ff8c82';
      ctx.textAlign = 'center';
      ctx.fillText(`-${legFuel}t FUEL`, mx, my + 2);

      prevX = target.x;
      prevY = target.y;
    }
    ctx.restore();
  }

  // Bodies with miniature rendered planet textures
  for (const b of world.bodies) {
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    const iconR = b.kind === 'star' ? 12 : b.kind === 'gas' ? 9.5 : b.kind === 'sanctuary' ? 8.5 : 6.8;

    if (b.texture && b.scanned) {
      ctx.drawImage(b.texture, bx - iconR, by - iconR, iconR * 2, iconR * 2);
    } else {
      ctx.fillStyle = !b.scanned ? '#5d6b8a' : b.surveyed ? '#56e39f' : '#ecc066';
      ctx.beginPath();
      ctx.arc(bx, by, iconR * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Show clean labels for key landmarks without crowding inner core
    const showLabel = b.scanned && b.kind !== 'star' && b.kind !== 'derelict' && b.name !== 'Astrolabe Anchorage' && b.name !== 'Cinder Basalt';
    if (showLabel) {
      ctx.font = '600 9px "SF Mono", Menlo, monospace';
      ctx.fillStyle = b.surveyed ? '#56e39f' : '#f4ebd4';
      ctx.textAlign = 'center';
      ctx.fillText(b.name, bx, by + iconR + 10);
    }
  }

  // Ship marker
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#4ee8d8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-4, 0); ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function pickBodyOnStarChart(clientX, clientY, width, height, bodies) {
  const cx = width * 0.5;
  const cy = height * 0.55;
  const mapR = Math.min(width * 0.28, height * 0.33);
  const scale = mapR / WORLD_RADIUS;

  let best = null;
  let bestD = 26;
  for (const b of bodies) {
    if (!b.scanned || b.kind === 'star') continue;
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    const d = Math.hypot(clientX - bx, clientY - by);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}
