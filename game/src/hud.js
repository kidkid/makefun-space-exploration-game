// Diegetic Astral Brass HUD, Field Journal, Discovery Toast Banner, and circular Astrolabe Radar

import { getNearestBody, UPGRADES } from './scanner.js';
import { SURFACE_H, SURFACE_W } from './surface.js';
import { getZoneForPos, isLandable, WORLD_RADIUS, ZONES } from './world.js';

export class HudController {
  constructor() {
    this.elVessel = document.getElementById('hud-vessel');
    this.elZone = document.getElementById('hud-zone');
    this.elBar1 = document.getElementById('bar-res1');
    this.elVal1 = document.getElementById('val-res1');
    this.elBar2 = document.getElementById('bar-res2');
    this.elVal2 = document.getElementById('val-res2');
    this.elRow3 = document.getElementById('row-res3');
    this.elBar3 = document.getElementById('bar-res3');
    this.elVal3 = document.getElementById('val-res3');
    this.elData = document.getElementById('val-data');
    this.elCharted = document.getElementById('val-charted');
    this.elMonoliths = document.getElementById('val-monoliths');
    this.elCycle = document.getElementById('val-cycle');
    this.elStorm = document.getElementById('storm-banner');
    this.elStormText = document.getElementById('storm-text');
    this.elSpeed = document.getElementById('hud-speed');
    this.elLog = document.getElementById('log-list');
    this.elTargetCard = document.getElementById('target-card');
    this.elTargetName = document.getElementById('target-name');
    this.elTargetKind = document.getElementById('target-kind');
    this.elTargetDesc = document.getElementById('target-desc');
    this.elTargetMeta = document.getElementById('target-meta');
    this.elTargetActions = document.getElementById('target-actions');
    this.elCoords = document.getElementById('chart-coords');
    this.elMiniTitle = document.getElementById('mini-title');
    this.elUpgradeDot = document.getElementById('upgrade-dot');
    this.elBtnOrbit = document.getElementById('btn-orbit');
    this.elLblScan = document.getElementById('lbl-scan');
    this.elLblAction = document.getElementById('lbl-action');
    this.elHint = document.getElementById('hint-line');
    this.elBanner = document.getElementById('discovery-banner');
    this.elDiscEyebrow = document.getElementById('disc-eyebrow');
    this.elDiscTitle = document.getElementById('disc-title');
    this.elDiscSub = document.getElementById('disc-sub');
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
    while (this.elLog.children.length > 14) this.elLog.lastElementChild.remove();
  }

  showBanner(state, eyebrow, title, sub, duration = 4.2) {
    state.banner = { eyebrow, title, sub, timer: duration };
    this.renderBanner(state);
  }

  renderBanner(state) {
    if (state.banner && state.banner.timer > 0) {
      this.elBanner.classList.remove('hidden');
      this.elDiscEyebrow.textContent = state.banner.eyebrow;
      this.elDiscTitle.textContent = state.banner.title;
      this.elDiscSub.textContent = state.banner.sub;
    } else {
      this.elBanner.classList.add('hidden');
    }
  }

  update(state, callbacks) {
    const { ship, world, mode, surface } = state;
    const onSurface = mode === 'surface' && surface;

    const fuelPct = Math.max(0, Math.min(100, (ship.fuel / ship.maxFuel) * 100));
    const hullPct = Math.max(0, Math.min(100, (ship.hull / ship.maxHull) * 100));

    this.elBar1.style.width = `${fuelPct}%`;
    this.elVal1.textContent = `${Math.round(ship.fuel)} / ${ship.maxFuel} t`;
    this.elBar2.style.width = `${hullPct}%`;
    this.elVal2.textContent = `${Math.round(ship.hull)}%`;

    this.elRow3.classList.toggle('hidden', !onSurface);
    this.elBtnOrbit.classList.toggle('hidden', !onSurface);

    if (onSurface) {
      this.elVessel.textContent = 'ROVER MULE-IV';
      this.elZone.textContent = `SURFACE · ${surface.body.name.toUpperCase()}`;
      this.elZone.style.color = '#4ee8d8';
      const battPct = Math.max(0, Math.min(100, (surface.rover.battery / surface.rover.maxBattery) * 100));
      this.elBar3.style.width = `${battPct}%`;
      this.elVal3.textContent = `${Math.round(surface.rover.battery)}% · ${surface.rover.cargo}/${surface.rover.maxCargo}`;
      this.elSpeed.textContent = `${Math.abs(Math.round(surface.rover.speed))} km/h`;
      this.elLblScan.textContent = 'SEISMIC PING';
      this.elLblAction.textContent = 'EXCAVATE CORE';
      this.elMiniTitle.textContent = 'SURFACE TOPOGRAPHY';
      this.elCoords.textContent = `${Math.round(surface.rover.x)}, ${Math.round(surface.rover.y)}`;
      this.elHint.textContent = 'WASD / Click: Drive Rover · SPACE: Seismic Ping · E: Excavate Core · R: Return to Orbit';
    } else {
      this.elVessel.textContent = 'ISV ALMAGEST';
      const zone = getZoneForPos(ship.x, ship.y);
      this.elZone.textContent = zone.name;
      this.elZone.style.color = zone.color;
      const spd = Math.round(Math.hypot(ship.vx, ship.vy));
      this.elSpeed.textContent = ship.slingshot ? `${spd} m/s · SLINGSHOT` : `${spd} m/s`;
      this.elLblScan.textContent = 'PULSE SCAN';
      this.elLblAction.textContent = 'SURVEY / LAND';
      this.elMiniTitle.textContent = 'ASTROLABE RADAR';
      this.elCoords.textContent = `${Math.round(ship.x)}, ${Math.round(ship.y)}`;
      this.elHint.textContent = 'WASD / Arrows: Thrust · Shift: Overdrive · SPACE: Scan · E: Land Rover / Survey · TAB: Star Chart';
    }

    this.elData.textContent = `✦ ${state.data}`;
    const totalSites = world.bodies.filter((b) => b.kind !== 'star' && b.kind !== 'station').length;
    this.elCharted.textContent = `${state.charted} / ${totalSites}`;
    this.elMonoliths.textContent = `${state.monoliths} / 3`;
    this.elCycle.textContent = `SOL ${String(1 + Math.floor(state.elapsed / 30)).padStart(2, '0')}`;

    // Solar storm status
    const storm = world.storm;
    this.elStorm.classList.toggle('active', storm.active);
    this.elStormText.textContent = storm.active
      ? `SOLAR FLARE ACTIVE · ${Math.ceil(storm.timer)}s REMAINING`
      : `SOLAR WIND: CALM · NEXT FLARE IN ${Math.ceil(storm.timer)}s`;

    const canAfford = UPGRADES.some((u) => !ship.upgrades[u.id] && state.data >= u.cost);
    this.elUpgradeDot.classList.toggle('hidden', !canAfford);

    this.renderBanner(state);
    this.updateTargetCard(state, callbacks);
    if (onSurface) this.drawSurfaceRadar(surface);
    else this.drawSpaceRadar(state);
  }

  updateTargetCard(state, callbacks) {
    if (state.mode === 'surface' && state.surface) {
      const { rover, sites, body } = state.surface;
      const near = sites.find((s) => !s.collected && Math.hypot(s.x - rover.x, s.y - rover.y) < 185);
      if (near) {
        this.elTargetCard.classList.remove('hidden');
        this.elTargetName.textContent = near.revealed ? near.name : 'Subsurface Signal';
        this.elTargetKind.textContent = near.kind === 'relic' ? 'PRECURSOR RUIN' : 'CORE VEIN';
        this.elTargetDesc.textContent = near.revealed
          ? `High-yield deposit on ${body.name}. Drive within drill reach to extract.`
          : 'Fire Seismic Ping [SPACE] to resolve subsurface signature.';
        this.elTargetMeta.textContent = near.revealed ? `YIELD: +${near.data} DATA${near.fuel ? ` · +${near.fuel}t FUEL` : ''}` : '';
        this.elTargetActions.innerHTML = '';
        if (Math.hypot(near.x - rover.x, near.y - rover.y) < 92) {
          const btn = document.createElement('button');
          btn.className = 'mod-btn primary';
          btn.type = 'button';
          btn.textContent = '[E] EXCAVATE CORE';
          btn.onclick = () => callbacks.onExcavate();
          this.elTargetActions.appendChild(btn);
        }
      } else {
        this.elTargetCard.classList.add('hidden');
      }
      return;
    }

    const { body, clearance } = getNearestBody(state.ship, state.world.bodies);
    if (body && clearance < 200) {
      this.elTargetCard.classList.remove('hidden');
      this.elTargetName.textContent = body.scanned ? body.name : 'Uncharted Signal';
      this.elTargetKind.textContent = body.scanned ? body.kind.toUpperCase() : 'SCAN REQUIRED';
      this.elTargetDesc.textContent = body.scanned
        ? body.desc
        : 'Fire Pulse Scanner [SPACE] to resolve planetary telemetry and orbital hazards.';
      this.elTargetMeta.textContent = body.scanned && body.dataReward > 0
        ? `REWARD: +${body.dataReward} DATA${isLandable(body) ? ' · ROVER LANDING READY' : ''}`
        : '';
      this.elTargetActions.innerHTML = '';

      if (clearance <= 145) {
        if (isLandable(body) && body.scanned) {
          const landBtn = document.createElement('button');
          landBtn.className = 'mod-btn primary';
          landBtn.type = 'button';
          landBtn.textContent = '[E] DEPLOY ROVER';
          landBtn.onclick = () => callbacks.onLand(body);
          this.elTargetActions.appendChild(landBtn);
        }
        if (body.kind === 'station' || (!body.surveyed && body.kind !== 'star')) {
          const btn = document.createElement('button');
          btn.className = isLandable(body) ? 'mod-btn' : 'mod-btn primary';
          btn.type = 'button';
          btn.textContent = body.kind === 'station' ? '[E] DOCK & REFUEL' : '[E] ORBITAL SURVEY';
          btn.onclick = () => callbacks.onSurvey(body);
          this.elTargetActions.appendChild(btn);
        }
      }
    } else {
      this.elTargetCard.classList.add('hidden');
    }
  }

  drawSpaceRadar(state) {
    const ctx = this.miniCtx;
    const size = this.minimap.width;
    const half = size * 0.5;
    const scale = (half - 10) / WORLD_RADIUS;

    ctx.clearRect(0, 0, size, size);

    // Compass crosshairs
    ctx.strokeStyle = 'rgba(236, 192, 102, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, 6); ctx.lineTo(half, size - 6);
    ctx.moveTo(6, half); ctx.lineTo(size - 6, half);
    ctx.stroke();

    for (const z of ZONES) {
      ctx.strokeStyle = z.color;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(half, half, z.maxDist * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const b of state.world.bodies) {
      const mx = half + b.x * scale;
      const my = half + b.y * scale;
      if (!b.scanned && Math.hypot(b.x - state.ship.x, b.y - state.ship.y) > 460) continue;
      ctx.fillStyle = b.kind === 'star' ? '#ffd16b' : b.surveyed ? '#56e39f' : b.scanned ? '#4ee8d8' : '#7c88a8';
      ctx.beginPath();
      ctx.arc(mx, my, b.kind === 'star' ? 3.8 : b.kind === 'monolith' || b.kind === 'sanctuary' ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const sx = half + state.ship.x * scale;
    const sy = half + state.ship.y * scale;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(state.ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.5, 0); ctx.lineTo(-4, -3.2); ctx.lineTo(-4, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawSurfaceRadar(surface) {
    const ctx = this.miniCtx;
    const size = this.minimap.width;
    ctx.clearRect(0, 0, size, size);

    const sx = (size - 24) / SURFACE_W;
    const sy = (size - 24) / SURFACE_H;
    const ox = 12;
    const oy = 12;

    // Lander dot
    ctx.fillStyle = '#ecc066';
    ctx.beginPath();
    ctx.arc(ox + surface.lander.x * sx, oy + surface.lander.y * sy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Sites
    for (const s of surface.sites) {
      if (s.collected) continue;
      ctx.fillStyle = s.revealed ? (s.kind === 'relic' ? '#ecc066' : '#4ee8d8') : 'rgba(236, 192, 102, 0.45)';
      ctx.beginPath();
      ctx.arc(ox + s.x * sx, oy + s.y * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rover arrow
    ctx.save();
    ctx.translate(ox + surface.rover.x * sx, oy + surface.rover.y * sy);
    ctx.rotate(surface.rover.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(5.5, 0); ctx.lineTo(-4, -3.2); ctx.lineTo(-4, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
