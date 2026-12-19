// Skyharbor valley: a harbour, a runway on the flat, patchwork fields,
// and a ridge of ember-lit hills guarding the east. All procedural and
// deterministic — the same valley greets every pilot, every screenshot.
import { PALETTE, VIEW, clamp, hash2, lerp } from './config.js';

// Height of the ground in metres at world (x east, z north).
export function groundHeight(x, z) {
  // Eastern ridge and northern shoulder.
  const ridge = Math.max(0, (x - 1500) / 2600) ** 2 * 620;
  const north = Math.max(0, (z - 2400) / 2800) ** 2 * 380;
  const rolling =
    Math.sin(x * 0.0016 + 1.7) * Math.cos(z * 0.0013 - 0.6) * 46 +
    Math.sin(x * 0.0041) * Math.sin(z * 0.0037 + 2.1) * 17;
  let h = 14 + rolling + ridge + north;
  // The sea takes the west; the coast shelves down to it.
  const coast = clamp((x + 1750) / 900, 0, 1);
  h = lerp(-26, h, coast * coast);
  // Flatten the airfield and town bench around the origin.
  const bench = clamp((Math.hypot(x, z - 250) - 620) / 850, 0, 1);
  h = lerp(9, h, bench * bench);
  return h;
}

export function biomeColor(x, z, h, dusk) {
  if (h < 1.5) return dusk ? '#27597a' : PALETTE.sea;
  if (h < 7) return PALETTE.sand;
  if (h > 430) return PALETTE.snow;
  if (h > 265) return PALETTE.rock;
  if (h > 150) return dusk ? '#4d7a52' : '#69975c';
  // Patchwork fields on the valley floor, keyed to a coarse farm grid.
  const fx = Math.floor((x + 4000) / 420), fz = Math.floor((z + 4000) / 420);
  const pick = hash2(fx, fz);
  const fields = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD];
  let c = fields[Math.floor(pick * 4) % 4];
  if (dusk) c = shade(c, 0.72);
  return c;
}

export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Camera: positioned behind/above the aircraft (or at the pilot's eyes in
// cockpit view), looking along heading with a touch of pitch and bank.
export function makeCamera(plane, mode) {
  const back = mode === 'cockpit' ? 2 : 46;
  const up = mode === 'cockpit' ? 3.2 : 13;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y + up,
    z: plane.z - Math.cos(plane.heading) * back,
    heading: plane.heading,
    pitch: plane.pitch * 0.55 - (mode === 'cockpit' ? 0.02 : 0.10),
    roll: plane.roll * (mode === 'cockpit' ? 0.92 : 0.55),
    focal: 780,
  };
}

// Project a world point; returns null when behind the camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  // Rotate into camera space: forward is (sin h, cos h), right is
  // (cos h, -sin h), so a point ahead-north stays centred at heading 0.
  let cx = dx * cosH - dz * sinH;
  let cz = dx * sinH + dz * cosH;
  let cy = dy;
  if (cz < 6) return null;
  const sinP = Math.sin(-cam.pitch), cosP = Math.cos(-cam.pitch);
  const py = cy * cosP - cz * sinP;
  const pz = cy * sinP + cz * cosP;
  if (pz < 6) return null;
  let sx = (cx / pz) * cam.focal;
  let sy = -(py / pz) * cam.focal;
  // Roll the whole frame around the view centre.
  const sinR = Math.sin(-cam.roll), cosR = Math.cos(-cam.roll);
  const rx = sx * cosR - sy * sinR;
  const ry = sx * sinR + sy * cosR;
  return { x: VIEW.width / 2 + rx, y: VIEW.height / 2 + ry, depth: pz, scale: cam.focal / pz };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, cam, dusk, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  if (dusk) {
    g.addColorStop(0, PALETTE.duskTop); g.addColorStop(0.42, PALETTE.duskMid);
    g.addColorStop(0.62, PALETTE.duskLow); g.addColorStop(1, '#5b4a63');
  } else {
    g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.66, PALETTE.skyLow); g.addColorStop(1, '#cfe3d8');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun: fixed over the western sea, so westbound legs fly into the light.
  const sun = project(cam, cam.x - 9000, cam.y + (dusk ? 420 : 2100), cam.z + 2600);
  if (sun) {
    const r = dusk ? 92 : 64;
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, r * 4.2);
    glow.addColorStop(0, dusk ? 'rgba(255,190,110,.95)' : 'rgba(255,246,205,.95)');
    glow.addColorStop(0.25, dusk ? 'rgba(255,150,80,.45)' : 'rgba(255,240,190,.4)');
    glow.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - r * 4.2, sun.y - r * 4.2, r * 8.4, r * 8.4);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = dusk ? '#ffd9a0' : '#fff8dc'; ctx.fill();
  }
  drawClouds(ctx, cam, dusk, time);
  drawFarRidge(ctx, cam, dusk);
}

function drawClouds(ctx, cam, dusk, time) {
  // Billowing cumulus anchored over the valley, drifting very slowly.
  for (let i = 0; i < 26; i++) {
    const seed = hash2(i, 77);
    const cx = -3600 + hash2(i, 3) * 7600 + Math.sin(time * 0.01 + i) * 30;
    const cz = -3600 + hash2(i, 9) * 7600;
    const cy = 620 + seed * 520;
    const p = project(cam, cx, cy, cz);
    if (!p || p.x < -320 || p.x > VIEW.width + 320 || p.y < -160 || p.y > VIEW.height) continue;
    const w = clamp(p.scale * (150 + seed * 190), 26, 380);
    ctx.fillStyle = dusk ? 'rgba(255,205,190,.82)' : 'rgba(255,255,255,.88)';
    for (let puff = 0; puff < 5; puff++) {
      const px = p.x + (puff - 2) * w * 0.30;
      const py = p.y + Math.sin(puff * 1.7 + i) * w * 0.05;
      const pr = w * (0.20 + 0.10 * Math.sin(puff * 2.3 + seed * 6));
      ctx.beginPath(); ctx.ellipse(px, py, pr * 1.5, pr * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = dusk ? 'rgba(190,120,140,.35)' : 'rgba(170,200,225,.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + w * 0.10, w * 0.62, w * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFarRidge(ctx, cam, dusk) {
  // Two silhouette ridges that parallax with heading, behind the real mesh.
  for (const layer of [{ amp: 96, base: 392, col: dusk ? '#584a72' : '#6f96b8', off: 0 },
                       { amp: 62, base: 430, col: dusk ? '#453a5e' : '#557f9e', off: 40 }]) {
    ctx.beginPath();
    ctx.moveTo(0, VIEW.height);
    for (let sx = 0; sx <= VIEW.width; sx += 32) {
      const bearing = cam.heading + (sx - VIEW.width / 2) / cam.focal;
      const h = Math.abs(Math.sin(bearing * 3.1 + layer.off)) * layer.amp
        + Math.abs(Math.sin(bearing * 7.7 + layer.off * 2)) * layer.amp * 0.45;
      // The west stays open water: fade the ridge out toward the sea.
      const west = clamp((Math.cos(bearing) + 0.25) * 1.6, 0.08, 1);
      ctx.lineTo(sx, layer.base - h * west + cam.pitch * 300);
    }
    ctx.lineTo(VIEW.width, VIEW.height);
    ctx.closePath();
    ctx.fillStyle = layer.col;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

// The ground mesh: world-aligned cells, painter-sorted far to near, with
// distance haze so the valley melts into the sky instead of ending.
export function drawGround(ctx, cam, dusk) {
  const cell = 190, radius = 3400;
  const gx0 = Math.floor((cam.x - radius) / cell), gx1 = Math.ceil((cam.x + radius) / cell);
  const gz0 = Math.floor((cam.z - radius) / cell), gz1 = Math.ceil((cam.z + radius) / cell);
  const quads = [];
  for (let gx = gx0; gx < gx1; gx++) {
    for (let gz = gz0; gz < gz1; gz++) {
      const x = gx * cell, z = gz * cell;
      const cxm = x + cell / 2, czm = z + cell / 2;
      const dist = Math.hypot(cxm - cam.x, czm - cam.z);
      if (dist > radius) continue;
      const corners = [[x, z], [x + cell, z], [x + cell, z + cell], [x, z + cell]];
      const pts = [];
      let ok = true;
      for (const [px, pz] of corners) {
        const p = project(cam, px, groundHeight(px, pz), pz);
        if (!p) { ok = false; break; }
        pts.push(p);
      }
      if (!ok) continue;
      if (pts.every(p => p.x < -260) || pts.every(p => p.x > VIEW.width + 260)) continue;
      if (pts.every(p => p.y > VIEW.height + 200)) continue;
      quads.push({ pts, dist, h: groundHeight(cxm, czm), x: cxm, z: czm });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    let col = biomeColor(q.x, q.z, q.h, dusk);
    // Checker the farmland a touch so speed over the ground reads clearly.
    if (q.h >= 7 && q.h < 150) {
      const chk = (Math.floor(q.x / 190) + Math.floor(q.z / 190)) % 2 === 0;
      if (chk && col.startsWith('#')) col = shade(col, 1.07);
    }
    poly(ctx, q.pts, col);
    const haze = clamp((q.dist - 1500) / 2100, 0, 0.72);
    if (haze > 0.02) {
      poly(ctx, q.pts, dusk ? `rgba(214,140,130,${haze})` : `rgba(190,220,238,${haze})`);
    }
  }
  drawSeaSparkle(ctx, cam, dusk);
  drawTown(ctx, cam, dusk);
  drawRunway(ctx, cam, dusk);
  drawTrees(ctx, cam, dusk);
}

function drawSeaSparkle(ctx, cam, dusk) {
  // Sun glitter lane on the harbour water, west of the coast.
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const x = -4400 + hash2(i, 21) * 2600;
    const z = -3400 + hash2(i, 33) * 6800;
    const p = project(cam, x, 0.5, z);
    if (!p || p.x < 0 || p.x > VIEW.width || p.y < 0 || p.y > VIEW.height) continue;
    const w = clamp(p.scale * 46, 2, 90);
    ctx.fillStyle = dusk ? 'rgba(255,190,120,.5)' : 'rgba(255,255,240,.45)';
    ctx.fillRect(p.x - w / 2, p.y, w, Math.max(1, p.scale * 2.2));
  }
  ctx.restore();
}

// Skyharbor town: whitewashed blocks with ember roofs clustered by the
// harbour, a lighthouse on the point, and boats at anchor.
export function townBuildings() {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const a = hash2(i, 5) * Math.PI * 2;
    const r = 180 + hash2(i, 6) * 620;
    const x = -760 + Math.cos(a) * r * 0.9;
    const z = 420 + Math.sin(a) * r;
    if (Math.abs(x) < 150 && z > -700 && z < 700) continue; // keep the strip clear
    out.push({ x, z, w: 34 + hash2(i, 7) * 46, d: 34 + hash2(i, 8) * 46, h: 22 + hash2(i, 9) * 58, seed: i });
  }
  return out;
}
const BUILDINGS = townBuildings();

function drawTown(ctx, cam, dusk) {
  const items = [];
  for (const b of BUILDINGS) {
    const dist = Math.hypot(b.x - cam.x, b.z - cam.z);
    if (dist > 3300) continue;
    items.push({ b, dist });
  }
  items.sort((a, c) => c.dist - a.dist);
  for (const { b } of items) {
    const gy = groundHeight(b.x, b.z);
    const hw = b.w / 2, hd = b.d / 2;
    const base = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([ox, oz]) =>
      project(cam, b.x + ox, gy, b.z + oz));
    const top = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([ox, oz]) =>
      project(cam, b.x + ox, gy + b.h, b.z + oz));
    if (base.some(p => !p) || top.some(p => !p)) continue;
    const wall = dusk ? '#cbb7a4' : '#f3ead8';
    const wallDark = dusk ? '#a68d78' : '#d8c9ae';
    for (let s = 0; s < 4; s++) {
      const n = (s + 1) % 4;
      poly(ctx, [base[s], base[n], top[n], top[s]], s % 2 ? wallDark : wall);
    }
    poly(ctx, top, dusk ? '#8a4a3a' : '#b45a3c'); // ember-tile roofs
    // Lit windows at dusk, shutter dots by day.
    const c = project(cam, b.x, gy + b.h * 0.55, b.z);
    if (c && c.scale > 0.05) {
      ctx.fillStyle = dusk ? 'rgba(255,205,120,.95)' : 'rgba(70,100,130,.8)';
      const s = clamp(c.scale * 7, 1, 5);
      ctx.fillRect(c.x - s * 1.6, c.y, s, s * 1.3);
      ctx.fillRect(c.x + s * 0.7, c.y, s, s * 1.3);
    }
  }
  drawLighthouse(ctx, cam, dusk);
  drawBoats(ctx, cam, dusk);
}

function drawLighthouse(ctx, cam, dusk) {
  const x = -1620, z = 980, gy = Math.max(groundHeight(x, z), 2);
  const base = project(cam, x, gy, z);
  const top = project(cam, x, gy + 118, z);
  if (!base || !top) return;
  const w = clamp(base.scale * 17, 2, 42);
  for (let band = 0; band < 4; band++) {
    const y0 = lerp(base.y, top.y, band / 4), y1 = lerp(base.y, top.y, (band + 1) / 4);
    const w0 = w * (1 - band * 0.13), w1 = w * (1 - (band + 1) * 0.13);
    poly(ctx, [{ x: base.x - w0, y: y0 }, { x: base.x + w0, y: y0 },
               { x: top.x + w1, y: y1 }, { x: top.x - w1, y: y1 }],
         band % 2 ? '#e8e2d4' : '#c44b3a');
  }
  ctx.beginPath(); ctx.arc(top.x, top.y - w * 0.25, w * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9a8'; ctx.fill();
  if (dusk) {
    const beam = ctx.createLinearGradient(top.x, top.y, top.x + 420, top.y + 60);
    beam.addColorStop(0, 'rgba(255,233,168,.5)'); beam.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = beam;
    poly(ctx, [{ x: top.x, y: top.y - 6 }, { x: top.x + 430, y: top.y + 34 }, { x: top.x + 430, y: top.y + 96 }, { x: top.x, y: top.y + 6 }], beam);
  }
}

function drawBoats(ctx, cam, dusk) {
  for (let i = 0; i < 9; i++) {
    const x = -2100 - hash2(i, 41) * 1500;
    const z = -1800 + hash2(i, 43) * 3800;
    const p = project(cam, x, 2, z);
    if (!p || p.x < -60 || p.x > VIEW.width + 60) continue;
    const s = clamp(p.scale, 0.02, 1.4);
    ctx.fillStyle = dusk ? '#5e4a52' : '#7a4a38';
    poly(ctx, [{ x: p.x - 26 * s, y: p.y }, { x: p.x + 30 * s, y: p.y },
               { x: p.x + 18 * s, y: p.y + 9 * s }, { x: p.x - 16 * s, y: p.y + 9 * s }], ctx.fillStyle);
    // Sail: a white triangle that reads at a glance from altitude.
    poly(ctx, [{ x: p.x, y: p.y - 52 * s }, { x: p.x, y: p.y - 2 * s }, { x: p.x + 24 * s, y: p.y - 2 * s }],
         dusk ? '#e8d8c8' : '#ffffff');
    poly(ctx, [{ x: p.x - 2 * s, y: p.y - 44 * s }, { x: p.x - 2 * s, y: p.y - 2 * s }, { x: p.x - 19 * s, y: p.y - 2 * s }],
         dusk ? '#d8c2ae' : '#f0e6d2');
  }
}

// Runway 36/18 on the bench: threshold bars, centreline dashes, edge
// lights and a windsock — the landing target for the dusk sortie.
export function drawRunway(ctx, cam, dusk) {
  const L = 1150, W = 64, gy = 9.4;
  const corners = [[-W / 2, -L / 2], [W / 2, -L / 2], [W / 2, L / 2], [-W / 2, L / 2]]
    .map(([x, z]) => project(cam, x, gy, z));
  if (corners.some(p => !p)) return;
  poly(ctx, corners, dusk ? '#3c414d' : '#4a505c');
  const strip = (x0, z0, x1, z1, col) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => project(cam, x, gy + 0.4, z));
    if (pts.some(p => !p)) return;
    poly(ctx, pts, col);
  };
  // Threshold piano keys at both ends.
  for (const end of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = -W / 2 + 6 + i * ((W - 12) / 6);
      strip(x, end * (L / 2 - 46), x + 5, end * (L / 2 - 8), '#f5f2e8');
    }
  }
  // Centreline dashes.
  for (let z = -L / 2 + 90; z < L / 2 - 80; z += 92) strip(-1.6, z, 1.6, z + 44, '#f5f2e8');
  // Edge lights: amber dots that take over as the light fails.
  for (let z = -L / 2; z <= L / 2; z += 115) {
    for (const side of [-1, 1]) {
      const p = project(cam, side * (W / 2 + 7), gy + 1.5, z);
      if (!p) continue;
      const r = clamp(p.scale * 2.4, 1, 5);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = dusk ? '#ffd98a' : '#fff3cf'; ctx.fill();
      if (dusk) { ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,200,110,.22)'; ctx.fill(); }
    }
  }
  // Approach light gantry south of the threshold.
  for (let i = 1; i <= 5; i++) {
    const p = project(cam, 0, gy + 2, -L / 2 - i * 62);
    if (!p) continue;
    const r = clamp(p.scale * 3, 1, 6);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#bfe9ff'; ctx.fill();
  }
  // Hangar + windsock beside the apron.
  const hangar = project(cam, 150, gy, -320);
  if (hangar) {
    const s = clamp(hangar.scale, 0.02, 2.2);
    poly(ctx, [{ x: hangar.x - 70 * s, y: hangar.y }, { x: hangar.x + 70 * s, y: hangar.y },
               { x: hangar.x + 58 * s, y: hangar.y - 42 * s }, { x: hangar.x - 58 * s, y: hangar.y - 42 * s }],
         dusk ? '#6b5a52' : '#8a97a3');
    poly(ctx, [{ x: hangar.x - 58 * s, y: hangar.y - 42 * s }, { x: hangar.x + 58 * s, y: hangar.y - 42 * s },
               { x: hangar.x, y: hangar.y - 66 * s }], dusk ? '#54443e' : '#6d7c88');
  }
}

function drawTrees(ctx, cam, dusk) {
  // Pine stands on the slopes and hedgerow trees on the floor: simple
  // dark cones that give the ground texture and a sense of height.
  const items = [];
  for (let i = 0; i < 340; i++) {
    const x = -2600 + hash2(i, 51) * 6400;
    const z = -3200 + hash2(i, 53) * 6600;
    const h = groundHeight(x, z);
    if (h < 8 || h > 330) continue;
    if (Math.abs(x) < 130 && Math.abs(z) < 720) continue;
    const dist = Math.hypot(x - cam.x, z - cam.z);
    if (dist > 3000) continue;
    items.push({ x, z, h, dist, seed: i });
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const t of items) {
    const p = project(cam, t.x, t.h, t.z);
    if (!p || p.x < -40 || p.x > VIEW.width + 40 || p.y > VIEW.height + 40) continue;
    const s = clamp(p.scale, 0.015, 2.4);
    const th = (26 + hash2(t.seed, 57) * 22) * s;
    ctx.fillStyle = dusk ? '#2e4a38' : '#2f6b3e';
    poly(ctx, [{ x: p.x - th * 0.34, y: p.y }, { x: p.x + th * 0.34, y: p.y },
               { x: p.x, y: p.y - th }], ctx.fillStyle);
    ctx.fillStyle = dusk ? '#3a5c44' : '#3d8550';
    poly(ctx, [{ x: p.x - th * 0.24, y: p.y - th * 0.42 }, { x: p.x + th * 0.24, y: p.y - th * 0.42 },
               { x: p.x, y: p.y - th * 1.18 }], ctx.fillStyle);
  }
}
