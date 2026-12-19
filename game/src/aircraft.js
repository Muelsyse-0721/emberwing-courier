// The Emberwing herself: a cream-and-ember twin-prop courier, drawn as
// layered vector shapes so she banks, pitches and waggles like a built
// aeroplane rather than a cursor. Cockpit view draws the panel instead.
import { PALETTE, VIEW, clamp } from './config.js';
import { project } from './terrain.js';

// Chase view: the aircraft sits centre-frame, slightly low, and the
// world rolls around her. `t` drives prop blur and beacon strobes.
export function drawAircraftChase(ctx, plane, t) {
  const cx = VIEW.width / 2;
  const cy = VIEW.height * 0.56 + Math.sin(t * 2.1) * 2.5;
  const bank = clamp(plane.roll, -1.1, 1.1);
  const pitchVis = clamp(plane.pitch, -0.6, 0.6);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.85);
  ctx.scale(1, 1 - Math.abs(pitchVis) * 0.22);
  ctx.translate(0, pitchVis * 46);

  // Soft shadow-side under-glow so she separates from bright fields.
  ctx.beginPath(); ctx.ellipse(0, 34, 215, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,30,50,.20)'; ctx.fill();

  const wing = (side) => {
    // Main wing with ember tip and aileron deflection from roll input.
    const deflect = side * clamp(plane.rollInput || 0, -1, 1) * 13;
    ctx.beginPath();
    ctx.moveTo(side * 26, -6);
    ctx.lineTo(side * 238, 16 + deflect);
    ctx.lineTo(side * 246, 34 + deflect);
    ctx.lineTo(side * 40, 26);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 40);
    g.addColorStop(0, '#fdf3dd'); g.addColorStop(1, '#e3cfa8');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,40,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    // Ember wingtip band + navigation light.
    ctx.beginPath();
    ctx.moveTo(side * 204, 11 + deflect * 0.9);
    ctx.lineTo(side * 238, 16 + deflect);
    ctx.lineTo(side * 246, 34 + deflect);
    ctx.lineTo(side * 212, 29 + deflect * 0.9);
    ctx.closePath();
    ctx.fillStyle = PALETTE.ember; ctx.fill();
    const nav = side < 0 ? '#ff5a4e' : '#4ee08a';
    ctx.beginPath(); ctx.arc(side * 243, 27 + deflect, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = nav; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 243, 27 + deflect, 11, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? 'rgba(255,90,78,.25)' : 'rgba(78,224,138,.25)'; ctx.fill();
    // Flap / aileron hinge line.
    ctx.beginPath();
    ctx.moveTo(side * 60, 22); ctx.lineTo(side * 200, 27 + deflect * 0.85);
    ctx.strokeStyle = 'rgba(90,64,40,.4)'; ctx.lineWidth = 1.4; ctx.stroke();
  };
  wing(-1); wing(1);

  // Engine nacelles with spinning prop discs.
  for (const side of [-1, 1]) {
    const ex = side * 104, ey = 12;
    ctx.beginPath(); ctx.ellipse(ex, ey, 30, 17, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f7ead0'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,40,.35)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(ex, ey + 6, 26, 9, 0, 0, Math.PI);
    ctx.fillStyle = PALETTE.ember; ctx.fill();
    const spin = 0.25 + plane.throttle * 0.75;
    ctx.beginPath(); ctx.ellipse(ex, ey - 2, 7, 44, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(40,44,52,${0.16 + spin * 0.20})`; ctx.fill();
    ctx.save();
    ctx.translate(ex, ey - 2); ctx.rotate(t * (6 + plane.throttle * 34) * side);
    ctx.fillStyle = 'rgba(35,38,46,.75)';
    ctx.fillRect(-2.4, -42, 4.8, 84);
    ctx.fillStyle = PALETTE.emberHot;
    ctx.fillRect(-2.4, -42, 4.8, 8); ctx.fillRect(-2.4, 34, 4.8, 8);
    ctx.restore();
    ctx.beginPath(); ctx.arc(ex, ey - 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#39424e'; ctx.fill();
  }

  // Tailplane and fin, behind the fuselage from this angle.
  ctx.beginPath();
  ctx.moveTo(-72, 44); ctx.lineTo(72, 44); ctx.lineTo(58, 58); ctx.lineTo(-58, 58);
  ctx.closePath(); ctx.fillStyle = '#efe0c2'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,40,.35)'; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-7, 52); ctx.lineTo(0, -2); ctx.lineTo(9, 52); ctx.closePath();
  ctx.fillStyle = PALETTE.ember; ctx.fill();

  // Fuselage: rounded body tapering to the tail, ember cheatline.
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#e8d5ae'); body.addColorStop(0.5, '#fff6e0'); body.addColorStop(1, '#e0c9a0');
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(40, -52, 48, -12, 42, 26);
  ctx.bezierCurveTo(38, 52, 20, 66, 0, 68);
  ctx.bezierCurveTo(-20, 66, -38, 52, -42, 26);
  ctx.bezierCurveTo(-48, -12, -40, -52, 0, -58);
  ctx.closePath(); ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,40,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-43, 18); ctx.quadraticCurveTo(0, 30, 43, 18);
  ctx.lineTo(41, 30); ctx.quadraticCurveTo(0, 42, -41, 30); ctx.closePath();
  ctx.fillStyle = PALETTE.ember; ctx.fill();
  // Rear cabin glazing: a dark band across the back of the cabin, seen
  // from behind and above in chase view, with sky reflected in it.
  ctx.beginPath();
  ctx.moveTo(-30, -38);
  ctx.quadraticCurveTo(0, -50, 30, -38);
  ctx.quadraticCurveTo(34, -18, 26, -8);
  ctx.quadraticCurveTo(0, -16, -26, -8);
  ctx.quadraticCurveTo(-34, -18, -30, -38);
  ctx.closePath();
  const glass = ctx.createLinearGradient(0, -50, 0, -6);
  glass.addColorStop(0, '#7fb6d9'); glass.addColorStop(0.55, '#274b63'); glass.addColorStop(1, '#1c3648');
  ctx.fillStyle = glass; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,40,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, -40); ctx.quadraticCurveTo(-6, -47, 8, -44);
  ctx.strokeStyle = 'rgba(230,248,255,.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  // Vertical fin rising from the rear fuselage, ember with a cream flash,
  // rudder hinge line deflecting a touch with the turn.
  const rudder = clamp(plane.rollInput || 0, -1, 1) * 7;
  ctx.beginPath();
  ctx.moveTo(-6, 34);
  ctx.quadraticCurveTo(-4, -6, 2, -34);
  ctx.quadraticCurveTo(10 + rudder, -38, 13 + rudder, -26);
  ctx.quadraticCurveTo(14 + rudder, 4, 10, 36);
  ctx.closePath();
  ctx.fillStyle = PALETTE.ember; ctx.fill();
  ctx.strokeStyle = 'rgba(120,52,20,.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(4, -30); ctx.quadraticCurveTo(8 + rudder, -4, 7, 30);
  ctx.strokeStyle = 'rgba(255,244,220,.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  // Exhaust stubs either side of the lower fuselage.
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 30, 44, 7, 4.5, side * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = '#4a4238'; ctx.fill();
  }
  // Registration on the rear fuselage.
  ctx.fillStyle = '#6b4a2f';
  ctx.font = '700 13px "Avenir Next", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBER-7', 0, 56);
  // Anti-collision beacon strobe.
  if ((t * 1.4) % 1 < 0.09) {
    ctx.beginPath(); ctx.arc(0, -58, 15, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,80,70,.45)'; ctx.fill();
  }
  // Landing gear when lowered: legs and wheels below the nacelles.
  if (plane.gear > 0.05) {
    const drop = plane.gear * 34;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(side * 96, 24); ctx.lineTo(side * 96, 24 + drop); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(side * 96, 30 + drop, 9, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#26262a'; ctx.fill();
      ctx.beginPath(); ctx.arc(side * 96, 30 + drop, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#c9ccd2'; ctx.fill();
    }
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 40); ctx.lineTo(0, 40 + drop * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 46 + drop * 0.8, 7, 10, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#26262a'; ctx.fill();
  }
  ctx.restore();
}

// Cockpit view: glareshield, six-pack instruments lit amber, yoke that
// moves with the pilot's inputs, and the nose over the harbour.
export function drawCockpit(ctx, plane, t, dusk) {
  const W = VIEW.width, H = VIEW.height;
  // Nose and prop arcs at the bottom centre.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, H); ctx.quadraticCurveTo(W / 2, H - 190, W / 2 + 150, H);
  ctx.closePath();
  const nose = ctx.createLinearGradient(0, H - 200, 0, H);
  nose.addColorStop(0, '#fdf3dd'); nose.addColorStop(1, '#d9c096');
  ctx.fillStyle = nose; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 150, H); ctx.quadraticCurveTo(W / 2, H - 190, W / 2 + 150, H);
  ctx.strokeStyle = PALETTE.ember; ctx.lineWidth = 7; ctx.stroke();
  for (const side of [-1, 1]) {
    const ex = W / 2 + side * 330, ey = H - 96;
    ctx.beginPath(); ctx.ellipse(ex, ey, 26, 118, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(40,44,52,${0.10 + plane.throttle * 0.16})`; ctx.fill();
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(t * (6 + plane.throttle * 34) * side);
    ctx.fillStyle = 'rgba(35,38,46,.6)'; ctx.fillRect(-3, -112, 6, 224);
    ctx.restore();
  }
  ctx.restore();
  // Window pillars.
  ctx.fillStyle = dusk ? '#241d24' : '#2c3440';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 0 : W, 0);
    ctx.lineTo(side < 0 ? 120 : W - 120, 0);
    ctx.lineTo(side < 0 ? 210 : W - 210, H);
    ctx.lineTo(side < 0 ? 0 : W, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, W, 44);
  // Panel.
  const panelY = H - 196;
  const panel = ctx.createLinearGradient(0, panelY, 0, H);
  panel.addColorStop(0, dusk ? '#33272c' : '#3d4654');
  panel.addColorStop(1, dusk ? '#1d151a' : '#232b36');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(120, H); ctx.lineTo(190, panelY + 26);
  ctx.quadraticCurveTo(W / 2, panelY - 34, W - 190, panelY + 26);
  ctx.lineTo(W - 120, H); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,107,.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Six-pack: airspeed, attitude, altimeter / turn, heading, vertical speed.
  const gauges = [
    { label: 'KNOTS', value: Math.round(plane.speed), max: 240 },
    { label: 'ATTITUDE', attitude: true },
    { label: 'ALT FT', value: Math.round(plane.y * 3.281 / 10) * 10, max: 6000 },
    { label: 'TURN', value: Math.round(clamp(plane.roll, -1, 1) * 30), max: 30, signed: true },
    { label: 'HEADING', value: Math.round(((plane.heading * 180 / Math.PI) + 360) % 360), max: 360 },
    { label: 'VS FPM', value: Math.round(plane.vs * 196.85 / 50) * 50, max: 2000, signed: true },
  ];
  gauges.forEach((g, i) => {
    const gx = W / 2 - 320 + (i % 3) * 138;
    const gy = panelY + 52 + Math.floor(i / 3) * 94;
    drawGauge(ctx, gx, gy, 40, g, plane, dusk);
  });
  // Engine cluster right: RPM, fuel, hull, throttle lever.
  const ex = W / 2 + 286;
  drawGauge(ctx, ex, panelY + 52, 36, { label: 'RPM', value: Math.round(600 + plane.throttle * 1900), max: 2600 }, plane, dusk);
  drawGauge(ctx, ex + 104, panelY + 52, 36, { label: 'FUEL', value: Math.round(plane.fuel), max: 100 }, plane, dusk);
  drawGauge(ctx, ex + 52, panelY + 146, 36, { label: 'HULL', value: Math.round(plane.hull), max: 100 }, plane, dusk);
  // Yoke, moving with roll and pitch inputs.
  const yokeX = W / 2 - 105 + clamp(plane.rollInput || 0, -1, 1) * 16;
  const yokeY = H - 58 + clamp(plane.pitchInput || 0, -1, 1) * 12;
  ctx.save();
  ctx.translate(yokeX, yokeY);
  ctx.rotate(clamp(plane.rollInput || 0, -1, 1) * 0.55);
  ctx.strokeStyle = '#171c24'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-72, -26); ctx.quadraticCurveTo(0, 14, 72, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, 44); ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath(); ctx.arc(0, 2, 13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Placard.
  ctx.fillStyle = 'rgba(255,233,196,.92)';
  ctx.font = '700 15px "Avenir Next", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('EMBER-7', W / 2 + 118, panelY + 146);
}

function drawGauge(ctx, x, y, r, g, plane, dusk) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = dusk ? '#191216' : '#141b24'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,107,.75)'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(160,215,255,.25)'; ctx.lineWidth = 1; ctx.stroke();
  if (g.attitude) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r - 7, 0, Math.PI * 2); ctx.clip();
    ctx.translate(x, y); ctx.rotate(-plane.roll);
    ctx.translate(0, clamp(plane.pitch, -0.6, 0.6) * r * 1.1);
    ctx.fillStyle = '#5d9fd6'; ctx.fillRect(-r, -r * 1.6, r * 2, r * 1.6);
    ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r, 0, r * 2, r * 1.6);
    ctx.fillStyle = '#fff'; ctx.fillRect(-r, -1.2, r * 2, 2.4);
    ctx.restore();
    ctx.strokeStyle = PALETTE.emberHot; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.52, y); ctx.lineTo(x - r * 0.16, y);
    ctx.moveTo(x + r * 0.16, y); ctx.lineTo(x + r * 0.52, y);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.emberHot; ctx.fill();
  } else {
    const frac = g.signed
      ? clamp(g.value / g.max, -1, 1) * 0.5 + 0.5
      : clamp(g.value / g.max, 0, 1);
    const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i >= 8 ? PALETTE.bad : 'rgba(220,240,255,.8)';
      ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * (r - 11), y + Math.sin(a) * (r - 11));
      ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5));
      ctx.stroke();
    }
    ctx.strokeStyle = PALETTE.emberHot; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * (r - 13), y + Math.sin(ang) * (r - 13)); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8edf2'; ctx.fill();
    ctx.fillStyle = '#fff4dc';
    ctx.font = `700 ${Math.round(r * 0.34)}px "Avenir Next", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(g.value), x, y + r * 0.58);
  }
  ctx.fillStyle = 'rgba(255,220,170,.9)';
  ctx.font = `700 ${Math.round(r * 0.24)}px "Avenir Next", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(g.label, x, y - r * 0.52);
}

// A glowing target ring floating over the valley, drawn as a true circle
// in the plane facing the pilot's course, with a beacon pillar of light.
export function drawRing(ctx, cam, ring, state, t) {
  const p = project(cam, ring.x, ring.y, ring.z);
  if (!p) return;
  const r = clamp(p.scale * ring.radius, 4, 460);
  const colours = { next: '#ffc46b', later: 'rgba(150,220,255,.75)', done: 'rgba(123,228,149,.38)' };
  const col = colours[state] || colours.later;
  // Light pillar to the ground so the next gate is findable from afar.
  if (state === 'next') {
    const g = project(cam, ring.x, ring.groundY, ring.z);
    if (g) {
      const grad = ctx.createLinearGradient(0, p.y, 0, g.y);
      grad.addColorStop(0, 'rgba(255,196,107,.34)');
      grad.addColorStop(1, 'rgba(255,196,107,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - Math.max(3, r * 0.16), p.y, Math.max(6, r * 0.32), g.y - p.y);
    }
  }
  const pulse = state === 'next' ? 1 + Math.sin(t * 4) * 0.035 : 1;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = col; ctx.lineWidth = clamp(r * 0.075, 2, 13); ctx.stroke();
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.88 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = state === 'next' ? 'rgba(255,244,220,.9)' : 'rgba(255,255,255,.35)';
  ctx.lineWidth = clamp(r * 0.028, 1, 4); ctx.stroke();
  // Four chevron studs so the ring reads as a gate, not a bubble.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sx = p.x + Math.cos(a) * r * pulse, sy = p.y + Math.sin(a) * r * pulse;
    ctx.beginPath(); ctx.arc(sx, sy, clamp(r * 0.07, 2, 9), 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
  }
  if (r > 26) {
    ctx.fillStyle = state === 'next' ? '#fff4dc' : 'rgba(230,245,255,.85)';
    ctx.font = `800 ${clamp(r * 0.34, 13, 44)}px "Avenir Next", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(ring.n), p.x, p.y);
    ctx.textBaseline = 'alphabetic';
  }
}

// Cargo drop pad: a painted circle with a windsock-bright banner, seen
// from altitude as the place the crate has to land.
export function drawPad(ctx, cam, pad, state, t) {
  const c = project(cam, pad.x, pad.y + 1, pad.z);
  if (!c) return;
  const r = clamp(c.scale * pad.radius, 3, 340);
  const col = state === 'next' ? '#ffc46b' : state === 'done' ? '#7be495' : 'rgba(170,225,255,.8)';
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.scale(1, 0.42);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = state === 'next' ? 'rgba(255,150,60,.30)' : 'rgba(90,160,220,.22)';
  ctx.fill();
  ctx.strokeStyle = col; ctx.lineWidth = clamp(r * 0.06, 2, 9); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = clamp(r * 0.035, 1, 5); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
  ctx.restore();
  if (state === 'next') {
    // Banner pole with a fluttering pennant.
    const top = project(cam, pad.x + pad.radius * 0.8, pad.y + 46, pad.z);
    if (top) {
      ctx.strokeStyle = 'rgba(240,240,240,.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(c.x + r * 0.8, c.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      const wave = Math.sin(t * 6) * 5;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.quadraticCurveTo(top.x + 34, top.y + 6 + wave, top.x + 58, top.y + 14 + wave);
      ctx.quadraticCurveTo(top.x + 32, top.y + 18 + wave, top.x, top.y + 22);
      ctx.closePath(); ctx.fillStyle = PALETTE.ember; ctx.fill();
    }
  }
}

// A falling cargo crate under a round parachute, swinging as it descends.
export function drawCrate(ctx, cam, crate, t) {
  const p = project(cam, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = clamp(p.scale, 0.02, 2.6);
  const sway = Math.sin(t * 2.4 + crate.seed) * 8 * s;
  // Canopy.
  ctx.beginPath();
  ctx.ellipse(p.x + sway, p.y - 34 * s, 30 * s, 15 * s, 0, Math.PI, Math.PI * 2);
  ctx.closePath(); ctx.fillStyle = '#e4573d'; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(p.x + sway, p.y - 34 * s, 17 * s, 15 * s, 0, Math.PI, Math.PI * 2);
  ctx.closePath(); ctx.fillStyle = '#fdf3dd'; ctx.fill();
  // Shroud lines.
  ctx.strokeStyle = 'rgba(40,40,48,.7)'; ctx.lineWidth = Math.max(1, 1.4 * s);
  for (const side of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.moveTo(p.x + sway + side * 27 * s, p.y - 33 * s);
    ctx.lineTo(p.x + side * 8 * s, p.y - 6 * s);
    ctx.stroke();
  }
  // The crate itself, stencilled with the courier mark.
  const w = 22 * s, h = 18 * s;
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
  ctx.strokeStyle = '#6e4520'; ctx.lineWidth = Math.max(1, 2 * s);
  ctx.strokeRect(p.x - w / 2, p.y - h / 2, w, h);
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y - h / 2); ctx.lineTo(p.x + w / 2, p.y + h / 2);
  ctx.moveTo(p.x + w / 2, p.y - h / 2); ctx.lineTo(p.x - w / 2, p.y + h / 2);
  ctx.stroke();
  if (s > 0.5) {
    ctx.fillStyle = '#fff4dc';
    ctx.font = `800 ${Math.round(11 * s)}px "Avenir Next", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('✉', p.x, p.y + 4 * s);
  }
}
