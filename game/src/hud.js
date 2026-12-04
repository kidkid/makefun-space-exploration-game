// HUD telemetry, expedition log, target inspector, and tactical star chart minimap

import { getZoneForPos, WORLD_RADIUS, ZONES } from './world.js';
import { getNearestBody, UPGRADES } from './scanner.js';

export class HudController {
  constructor() {
    this.elFuelBar = document.getElementById('bar-fuel');
    this.elHullBar = document.getElementById('bar-hull');
    this.elFuelVal = document.getElementById('val-fuel');
    this.elHullVal = document.getElementById('val-hull');
    this.elData = document.getElementById('val-data');
    this.elCharted = document.getElementById('val-charted');
    this.elMonoliths = document.getElementById('val-monoliths');
    this.elCycle = document.getElementById('val-cycle');
    this.elZone = document.getElementById('hud-zone');
    this.elSpeed = document.getElementById('hud-speed');
    this.elLog = document.getElementById('log-list');
    this.elTargetCard = document.getElementById('target-card');
    this.elTargetName = document.getElementById('target-name');
    this.elTargetKind = document.getElementById('target-kind');
    this.elTargetDesc = document.getElementById('target-desc');
    this.elTargetActions = document.getElementById('target-actions');
    this.elCoords = document.getElementById('chart-coords');
    this.elUpgradeDot = document.getElementById('upgrade-dot');
    this.minimap = document.getElementById('minimap-canvas');
    this.miniCtx = this.minimap.getContext('2d');
  }

  addLog(timeSec, message, kind = 'normal') {
    const mins = String(Math.floor(timeSec / 60)).padStart(2, '0');
    const secs = String(Math.floor(timeSec % 60)).padStart(2, '0');
    const li = document.createElement('li');
    if (kind !== 'normal') li.classList.add(kind);
    li.innerHTML = `<span class="log-time">[${mins}:${secs}]</span>${escapeHtml(message)}`;
    this.elLog.prepend(li);
    while (this.elLog.children.length > 14) {
      this.elLog.lastElementChild.remove();
    }
  }

  update(state, onSurveyClick) {
    const { ship, world } = state;
    const fuelPct = Math.max(0, Math.min(100, (ship.fuel / ship.maxFuel) * 100));
    const hullPct = Math.max(0, Math.min(100, (ship.hull / ship.maxHull) * 100));

    this.elFuelBar.style.width = `${fuelPct}%`;
    this.elHullBar.style.width = `${hullPct}%`;
    this.elFuelVal.textContent = `${Math.round(ship.fuel)} / ${ship.maxFuel} t`;
    this.elHullVal.textContent = `${Math.round(ship.hull)}%`;
    this.elData.textContent = `✦ ${state.data}`;

    const totalSites = world.bodies.filter((b) => b.kind !== 'star' && b.kind !== 'station').length;
    this.elCharted.textContent = `${state.charted} / ${totalSites}`;
    this.elMonoliths.textContent = `${state.monoliths} / 3`;
    this.elCycle.textContent = `SOL ${String(1 + Math.floor(state.elapsed / 30)).padStart(2, '0')}`;

    const zone = getZoneForPos(ship.x, ship.y);
    this.elZone.textContent = zone.name;
    this.elZone.style.color = zone.color;

    const speed = Math.round(Math.hypot(ship.vx, ship.vy));
    this.elSpeed.textContent = ship.slingshot ? `${speed} m/s · SLINGSHOT` : `${speed} m/s`;
    this.elCoords.textContent = `${Math.round(ship.x)}, ${Math.round(ship.y)}`;

    // Upgrade dot indicator
    const canAfford = UPGRADES.some((u) => !ship.upgrades[u.id] && state.data >= u.cost);
    this.elUpgradeDot.classList.toggle('hidden', !canAfford);

    // Nearest body target card
    const { body, clearance } = getNearestBody(ship, world.bodies);
    if (body && clearance < 175) {
      this.elTargetCard.classList.remove('hidden');
      this.elTargetName.textContent = body.scanned ? body.name : 'Uncharted Signal';
      this.elTargetKind.textContent = body.scanned ? body.kind.toUpperCase() : 'SCAN REQUIRED';
      this.elTargetDesc.textContent = body.scanned
        ? body.desc
        : 'Fire Pulse Scanner [SPACE] to resolve planetary telemetry.';
      this.elTargetActions.innerHTML = '';

      if (clearance <= 130 && (body.kind === 'station' || (!body.surveyed && body.kind !== 'star'))) {
        const btn = document.createElement('button');
        btn.className = 'mod-btn primary';
        btn.type = 'button';
        btn.textContent = body.kind === 'station' ? '[E] DOCK & REFUEL' : '[E] SURVEY SITE';
        btn.onclick = () => onSurveyClick(body);
        this.elTargetActions.appendChild(btn);
      }
    } else {
      this.elTargetCard.classList.add('hidden');
    }

    this.drawMinimap(state);
  }

  drawMinimap(state) {
    const ctx = this.miniCtx;
    const size = this.minimap.width;
    const half = size * 0.5;
    const scale = (half - 8) / WORLD_RADIUS;

    ctx.clearRect(0, 0, size, size);

    // Zone circles
    for (const z of ZONES) {
      ctx.strokeStyle = z.color;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(half, half, z.maxDist * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Celestial bodies
    for (const b of state.world.bodies) {
      const mx = half + b.x * scale;
      const my = half + b.y * scale;
      if (!b.scanned && Math.hypot(b.x - state.ship.x, b.y - state.ship.y) > 420) continue;
      ctx.fillStyle = b.kind === 'star' ? '#ffd269' : b.surveyed ? '#44e5a0' : b.scanned ? '#4de3ff' : '#647696';
      ctx.beginPath();
      ctx.arc(mx, my, b.kind === 'star' ? 3.5 : b.kind === 'monolith' || b.kind === 'sanctuary' ? 3 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship position & heading
    const sx = half + state.ship.x * scale;
    const sy = half + state.ship.y * scale;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5, 0);
    ctx.lineTo(-4, -3);
    ctx.lineTo(-4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
