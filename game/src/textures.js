// Offscreen procedural pixel-level 3D-shaded planet & star texture generator (FBM + Fresnel + clouds)

function hash2(ix, iy, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, seed, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq, seed + i * 31);
    freq *= 2.05;
    amp *= 0.5;
  }
  return val;
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

export function bakeBodyTexture(body) {
  const size = Math.min(220, Math.max(96, Math.round(body.radius * 3.0)));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const half = size * 0.5;
  const invR = 1 / (half - 2);
  // Light vector pointing toward central star at (0,0)
  const lightAngle = body.kind === 'star' ? 0 : Math.atan2(-body.y, -body.x);
  const lx = Math.cos(lightAngle) * 0.82;
  const ly = Math.sin(lightAngle) * 0.82;
  const lz = 0.57;

  const seed = body.seed || 17;

  for (let py = 0; py < size; py++) {
    const ny = (py - half) * invR;
    for (let px = 0; px < size; px++) {
      const nx = (px - half) * invR;
      const r2 = nx * nx + ny * ny;
      if (r2 > 1.0) continue;

      const nz = Math.sqrt(Math.max(0, 1.0 - r2));
      const idx = (py * size + px) * 4;
      // Spherical longitude / latitude coordinates
      const lon = Math.atan2(nx, nz) * 1.45;
      const lat = Math.asin(Math.max(-1, Math.min(1, ny))) * 1.45;

      const ndl = nx * lx + ny * ly + nz * lz;
      const diffuse = Math.max(0.06, Math.min(1.0, ndl * 0.95 + 0.16));
      const fresnel = Math.pow(1 - nz, 2.8);

      let r = 80;
      let g = 120;
      let b = 180;

      if (body.kind === 'star') {
        const warp = fbm(lon * 2.8, lat * 2.8, seed + 9, 3);
        const gran = fbm(lon * 5.2 + warp * 1.8, lat * 5.2 - warp * 1.4, seed, 4);
        const limb = Math.pow(nz, 0.35);
        r = clamp(255 * (0.94 + gran * 0.12));
        g = clamp((140 + gran * 115) * (0.65 + 0.35 * limb));
        b = clamp((40 + gran * 135) * limb);
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
        continue;
      }

      if (body.kind === 'ocean') {
        const elev = fbm(lon * 2.2, lat * 2.2, seed, 5);
        const clouds = fbm(lon * 3.1 + 4.2, lat * 2.7 - 1.5, seed + 77, 4);
        const ice = Math.abs(ny) > 0.76 + (elev - 0.5) * 0.18;

        if (ice) {
          r = 228; g = 240; b = 248;
        } else if (elev < 0.49) {
          const depth = elev / 0.49;
          r = mix(14, 34, depth);
          g = mix(52, 138, depth);
          b = mix(118, 198, depth);
          // Specular sunlight glint on water
          const hx = lx; const hy = ly; const hz = lz + 1;
          const hLen = Math.hypot(hx, hy, hz);
          const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen), 24);
          r += spec * 135; g += spec * 145; b += spec * 130;
        } else if (elev < 0.54) {
          r = 188; g = 168; b = 114;
        } else if (elev < 0.68) {
          const t = (elev - 0.54) / 0.14;
          r = mix(48, 128, t);
          g = mix(128, 138, t);
          b = mix(74, 72, t);
        } else {
          r = 198; g = 192; b = 184;
        }

        const cloudAlpha = Math.max(0, (clouds - 0.53) * 2.4);
        r = mix(r, 245, Math.min(0.82, cloudAlpha));
        g = mix(g, 248, Math.min(0.82, cloudAlpha));
        b = mix(b, 255, Math.min(0.82, cloudAlpha));

        r = r * diffuse + fresnel * 82 * Math.max(0.15, ndl + 0.35);
        g = g * diffuse + fresnel * 195 * Math.max(0.15, ndl + 0.35);
        b = b * diffuse + fresnel * 245 * Math.max(0.15, ndl + 0.35);
      } else if (body.kind === 'gas') {
        const turb = fbm(lon * 2.5, lat * 4.5, seed, 4);
        const band = Math.sin((ny * 8.5 + turb * 2.1) * Math.PI * 0.5) * 0.5 + 0.5;
        const fine = fbm(lon * 5.0 + turb * 2.2, lat * 9.0, seed + 19, 3);
        const isViolet = body.zone === 'rim';

        // Great storm oval
        const sdx = (nx - 0.22) * 3.1;
        const sdy = (ny + 0.18) * 5.4;
        const storm = Math.exp(-(sdx * sdx + sdy * sdy) * 1.9);

        if (isViolet) {
          r = mix(68, 168, band * 0.75 + fine * 0.25);
          g = mix(54, 126, band * 0.7 + fine * 0.3);
          b = mix(126, 224, band * 0.8 + fine * 0.2);
          r = mix(r, 232, storm * 0.7);
          g = mix(g, 166, storm * 0.55);
        } else {
          r = mix(132, 242, band * 0.75 + fine * 0.25);
          g = mix(78, 188, band * 0.72 + fine * 0.28);
          b = mix(46, 118, band * 0.65 + fine * 0.35);
          r = mix(r, 225, storm * 0.85);
          g = mix(g, 92, storm * 0.72);
          b = mix(b, 58, storm * 0.7);
        }

        const rimCol = isViolet ? [175, 130, 255] : [255, 204, 132];
        r = r * diffuse + fresnel * rimCol[0] * Math.max(0.18, ndl + 0.3);
        g = g * diffuse + fresnel * rimCol[1] * Math.max(0.18, ndl + 0.3);
        b = b * diffuse + fresnel * rimCol[2] * Math.max(0.18, ndl + 0.3);
      } else if (body.kind === 'volcanic') {
        const rock = fbm(lon * 3.2, lat * 3.2, seed, 5);
        const ridge = Math.abs(fbm(lon * 4.5 + 2.1, lat * 4.5, seed + 41, 4) - 0.5);
        const lava = ridge < 0.042 ? (1 - ridge / 0.042) : 0;

        r = mix(48, 124, rock) * diffuse + lava * 255;
        g = mix(32, 62, rock) * diffuse + lava * 138;
        b = mix(34, 54, rock) * diffuse + lava * 32;
        r += fresnel * 165 * Math.max(0.2, ndl + 0.3);
        g += fresnel * 75 * Math.max(0.2, ndl + 0.3);
      } else if (body.kind === 'cryo' || body.kind === 'comet') {
        const crust = fbm(lon * 3.0, lat * 3.0, seed, 5);
        const crack = Math.abs(fbm(lon * 5.2, lat * 5.2, seed + 63, 3) - 0.5);
        const rift = crack < 0.055 ? (1 - crack / 0.055) : 0;

        r = mix(128, 226, crust) * diffuse - rift * 45 + fresnel * 115;
        g = mix(178, 244, crust) * diffuse + rift * 25 + fresnel * 215;
        b = mix(206, 255, crust) * diffuse + rift * 60 + fresnel * 255;
      } else if (body.kind === 'singularity') {
        const edge = Math.pow(1 - nz, 3.6);
        r = edge * 215;
        g = edge * 130;
        b = edge * 255;
      }

      data[idx] = clamp(r);
      data[idx + 1] = clamp(g);
      data[idx + 2] = clamp(b);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}
