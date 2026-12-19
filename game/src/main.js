// Emberwing Courier — flight model, sortie logic and the frame loop.
// A complete little flight game: three sorties over Skyharbor valley,
// chase and cockpit cameras, throttle/stall/fuel/damage, ring gates,
// parachute mail drops and a graded dusk landing.
import { PLANE, VIEW, WORLD, clamp, headingDeg, lerp, wrapAngle } from './config.js';
import { drawGround, drawSky, groundHeight, makeCamera } from './terrain.js';
import { drawAircraftChase, drawCockpit, drawCrate, drawPad, drawRing } from './aircraft.js';
import { drawBriefing, drawDebrief, drawHud, drawPause, drawTitle } from './hud.js';
import { MISSIONS, gradeFor, landingScore, landingVerdict } from './missions.js';
import { CourierAudio } from './audio.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const toastEl = document.getElementById('toast');
const audio = new CourierAudio();

const state = {
  mode: 'title',            // title | briefing | flying | paused | debrief
  missions: MISSIONS,
  mission: MISSIONS[0],
  dusk: false,
  camera: 'chase',
  invertPitch: true,
  time: 0,
  elapsed: 0,
  score: 0,
  done: 0,
  cratesLeft: 0,
  crates: [],
  particles: [],
  stalled: false,
  windNote: '',
  debrief: null,
  best: loadBest(),
  plane: freshPlane(MISSIONS[0]),
  keys: new Set(),
  mouse: { down: false, x: 0, y: 0, steerX: 0, steerY: 0 },
  alarmCooldown: 0,
  prevRingSide: 0,
  touchdown: null,
};

function loadBest() {
  try { return JSON.parse(localStorage.getItem('emberwing-best') || '{}'); }
  catch { return {}; }
}
function saveBest() {
  try { localStorage.setItem('emberwing-best', JSON.stringify(state.best)); } catch { /* private mode */ }
}

function freshPlane(mission) {
  const s = mission.start;
  return {
    x: s.x, y: s.y, z: s.z, heading: s.heading,
    pitch: 0.02, roll: 0, rollInput: 0, pitchInput: 0,
    speed: s.speed, vs: 0, throttle: s.throttle,
    fuel: PLANE.fuelCapacity, hull: PLANE.hullCapacity,
    gear: mission.id === 'landing' ? 0 : 0, gearTarget: 0,
    flaps: false, brake: false, onGround: false,
  };
}

function startSortie(mission) {
  state.mission = mission;
  state.dusk = mission.dusk;
  state.plane = freshPlane(mission);
  state.elapsed = 0;
  state.score = 0;
  state.done = 0;
  state.crates = [];
  state.particles = [];
  state.cratesLeft = mission.crates;
  state.stalled = false;
  state.touchdown = null;
  state.prevRingSide = 0;
  state.mode = 'flying';
  toast(`${mission.title} — ${mission.subtitle}`);
}

function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toastEl.classList.remove('show'), 3400);
}

// ---- Input ---------------------------------------------------------------
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
window.addEventListener('keydown', (e) => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (e.repeat) return;
  audio.ensure();
  state.keys.add(e.code);
  handleKeyPress(e.code);
});
window.addEventListener('keyup', (e) => state.keys.delete(e.code));
canvas.addEventListener('pointerdown', (e) => {
  audio.ensure();
  state.mouse.down = true;
  state.mouse.x = e.clientX; state.mouse.y = e.clientY;
  if (state.mode === 'title') { state.mode = 'briefing'; }
  else if (state.mode === 'briefing') startSortie(state.mission);
});
window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  state.mouse.steerX = 0; state.mouse.steerY = 0;
});
window.addEventListener('pointermove', (e) => {
  if (!state.mouse.down) return;
  state.mouse.steerX = clamp((e.clientX - state.mouse.x) / 190, -1, 1);
  state.mouse.steerY = clamp((e.clientY - state.mouse.y) / 170, -1, 1);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.mode === 'flying') {
    state.plane.throttle = clamp(state.plane.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
  }
}, { passive: false });

function handleKeyPress(code) {
  const digit = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
  if (digit !== undefined && state.mode !== 'flying') {
    state.mission = MISSIONS[digit];
    state.dusk = state.mission.dusk;
    state.plane = freshPlane(state.mission);
    if (state.mode === 'debrief') state.mode = 'briefing';
    return;
  }
  switch (code) {
    case 'Enter':
      if (state.mode === 'title') state.mode = 'briefing';
      else if (state.mode === 'briefing') startSortie(state.mission);
      else if (state.mode === 'debrief') startSortie(state.mission);
      break;
    case 'Escape':
      if (state.mode === 'paused' || state.mode === 'debrief' || state.mode === 'briefing') {
        state.mode = 'title';
        state.plane = freshPlane(state.mission);
      } else if (state.mode === 'flying') state.mode = 'paused';
      break;
    case 'KeyP':
      if (state.mode === 'flying') state.mode = 'paused';
      else if (state.mode === 'paused') state.mode = 'flying';
      break;
    case 'KeyC':
      state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
      toast(state.camera === 'cockpit' ? 'Cockpit view — instruments lit' : 'Chase view');
      break;
    case 'KeyM': toast(audio.toggleMute() ? 'Sound off' : 'Sound on'); break;
    case 'KeyI': if (state.mode === 'paused') state.invertPitch = !state.invertPitch; break;
    case 'KeyR': if (state.mode === 'flying' || state.mode === 'paused') startSortie(state.mission); break;
    case 'KeyF':
      if (state.mode === 'flying') {
        state.plane.flaps = !state.plane.flaps;
        toast(state.plane.flaps ? 'Flaps out — slower, draggier, kinder' : 'Flaps up');
        audio.clunk();
      }
      break;
    case 'KeyG':
      if (state.mode === 'flying') {
        state.plane.gearTarget = state.plane.gearTarget > 0.5 ? 0 : 1;
        toast(state.plane.gearTarget ? 'Gear coming down' : 'Gear coming up');
        audio.clunk();
      }
      break;
    case 'KeyB':
      if (state.mode === 'flying') state.plane.brake = !state.plane.brake;
      break;
    case 'Space':
      if (state.mode === 'flying') dropCrate();
      break;
    default: break;
  }
}

function readControls() {
  const k = state.keys;
  let roll = 0, pitch = 0;
  if (k.has('ArrowLeft') || k.has('KeyA')) roll -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) roll += 1;
  if (k.has('ArrowUp') || k.has('KeyW')) pitch += state.invertPitch ? -1 : 1;
  if (k.has('ArrowDown') || k.has('KeyS')) pitch += state.invertPitch ? 1 : -1;
  if (state.mouse.down) {
    roll += state.mouse.steerX;
    pitch += state.mouse.steerY * (state.invertPitch ? 1 : -1);
  }
  let throttleDelta = 0;
  if (k.has('ShiftLeft') || k.has('ShiftRight')) throttleDelta += 0.55;
  if (k.has('ControlLeft') || k.has('ControlRight')) throttleDelta -= 0.55;
  return { roll: clamp(roll, -1, 1), pitch: clamp(pitch, -1, 1), throttleDelta };
}

// ---- Flight model ----------------------------------------------------------
// Arcade-true rather than simulator-true: throttle makes speed, speed and
// pitch make climb, bank makes turn, and the stall is always honest.
function stepFlight(dt) {
  const plane = state.plane;
  const ctl = readControls();
  plane.rollInput = ctl.roll;
  plane.pitchInput = ctl.pitch;
  plane.throttle = clamp(plane.throttle + ctl.throttleDelta * dt, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;
  plane.gear = clamp(plane.gear + Math.sign(plane.gearTarget - plane.gear) * dt * 0.55, 0, 1);

  const targetRoll = ctl.roll * 1.02;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  const pitchAuthority = clamp(plane.speed / 95, 0.25, 1.15);
  plane.pitch = clamp(plane.pitch + ctl.pitch * dt * 0.85 * pitchAuthority, -0.62, 0.58);
  if (Math.abs(ctl.pitch) < 0.05) plane.pitch += (0.015 - plane.pitch) * dt * 0.55;

  const stall = plane.flaps ? PLANE.stallSpeedFlaps : PLANE.stallSpeed;
  state.stalled = plane.speed < stall && !plane.onGround;
  if (state.stalled) {
    plane.pitch = clamp(plane.pitch - dt * 0.75, -0.62, 0.58); // nose drops
    plane.roll += Math.sin(state.time * 7.3) * dt * 0.55;      // wing rock
    if (state.alarmCooldown <= 0) { audio.alarm(); state.alarmCooldown = 1.4; }
  }
  state.alarmCooldown -= dt;

  // Energy: engine thrust vs drag, gravity along the flight path, gear
  // and flap drag. Speed is in knots, position in metres.
  const thrust = plane.throttle * 46;
  const drag = 0.00165 * plane.speed * plane.speed
    + (plane.flaps ? 5.2 : 0) + plane.gear * 4.4
    + Math.abs(plane.roll) * 2.6;
  const gravityAlongPath = Math.sin(plane.pitch) * 34;
  plane.speed = clamp(plane.speed + (thrust - drag - gravityAlongPath) * dt, 0, PLANE.maxSpeed);

  // Turn rate grows with bank, eases as speed builds.
  const turnRate = Math.tan(clamp(plane.roll, -1.15, 1.15)) * 9.81 / Math.max(plane.speed * 0.514, 18);
  plane.heading = wrapAngle(plane.heading + turnRate * dt * (plane.onGround ? 0.25 : 1));

  // Vertical speed from pitch and speed, minus stall sink.
  const climb = Math.sin(plane.pitch) * plane.speed * 0.514;
  const sink = state.stalled ? (stall - plane.speed) * 0.34 : 0;
  plane.vs = climb - sink - (plane.speed < stall + 14 && !plane.onGround ? 1.6 : 0);

  // Wind: a gentle harbour breeze from the west, stronger at altitude,
  // which cargo drops have to allow for.
  const windX = 3.2 + clamp(plane.y / 220, 0, 4.5);
  const windZ = 1.1;
  state.windNote = state.mission.id === 'cargo' && plane.y > 120
    ? `WIND ${Math.round(windX * 1.94)} KT FROM THE WEST` : '';

  const ground = Math.max(groundHeight(plane.x, plane.z), 0);
  if (!plane.onGround) {
    plane.x += (Math.sin(plane.heading) * plane.speed * 0.514 + windX * 0.35) * dt;
    plane.z += (Math.cos(plane.heading) * plane.speed * 0.514 + windZ * 0.35) * dt;
    plane.y += plane.vs * dt;
  } else {
    // Rolling on the ground: throttle accelerates, brake and drag stop.
    plane.x += Math.sin(plane.heading) * plane.speed * 0.514 * dt;
    plane.z += Math.cos(plane.heading) * plane.speed * 0.514 * dt;
    plane.y = ground + 3.2;
    plane.vs = 0;
    plane.pitch += (0.01 - plane.pitch) * dt * 4;
    if (plane.brake) plane.speed = Math.max(0, plane.speed - 26 * dt);
    if (plane.speed > (plane.flaps ? 52 : 66) && ctl.pitch > 0.35) {
      plane.onGround = false; // rotate
      plane.y += 2;
      toast('Airborne — Ember-7 climbing away');
    }
  }

  // Fuel burn follows throttle; an empty tank is a glider with opinions.
  plane.fuel = clamp(plane.fuel - dt * (0.16 + plane.throttle * 0.85), 0, 100);

  // Valley rim: a soft turn-home rather than a wall.
  const rimDist = Math.hypot(plane.x, plane.z);
  if (rimDist > WORLD.rim) {
    const home = Math.atan2(-plane.x, -plane.z);
    plane.heading += wrapAngle(home - plane.heading) * dt * 0.5;
    if (state.alarmCooldown <= 0) { toast('Ridge wind turns you back to Skyharbor'); state.alarmCooldown = 4; }
  }

  handleGroundContact(ground);
  audio.update(plane, state.mode === 'flying');
}

function handleGroundContact(ground) {
  const plane = state.plane;
  const floorY = ground + 3.2;
  if (plane.onGround || plane.y > floorY) return;
  const onRunway = Math.abs(plane.x) < WORLD.runway.width / 2 + 6
    && Math.abs(plane.z) < WORLD.runway.length / 2;
  const sinkFpm = Math.abs(Math.min(plane.vs, 0)) * 196.85;
  const headingErr = Math.abs(((headingDeg(plane.heading) + 180) % 360) - 180);
  const gentle = sinkFpm < 620 && Math.abs(plane.roll) < 0.42;
  if (gentle && (onRunway || ground < 30)) {
    // A landing (or a very committed arrival on the flat).
    const touch = {
      sinkFpm, speedKt: plane.speed, centrelineM: plane.x,
      headingErrDeg: Math.min(headingErr, 360 - headingErr),
      gearDown: plane.gear > 0.9, bounced: sinkFpm > 430,
      onRunway,
    };
    if (!state.touchdown) state.touchdown = touch;
    plane.onGround = true;
    plane.y = floorY;
    plane.vs = 0;
    audio.clunk();
    burst(plane.x, plane.y, plane.z, '#e8dcc2', 22);
    if (!touch.gearDown) {
      plane.hull = clamp(plane.hull - 34, 0, 100);
      toast('Belly landing! The mail is fine. The paint is not.');
    } else if (onRunway) {
      toast(`Touchdown ${Math.round(sinkFpm)} fpm at ${Math.round(plane.speed)} kt`);
    } else {
      plane.hull = clamp(plane.hull - 12, 0, 100);
      toast('Down in a field — rough, but down');
    }
    if (state.mission.id === 'landing' && onRunway) finishLanding(touch);
    return;
  }
  // Hard arrival: hull pays, and if the hull is spent the sortie ends.
  const damage = clamp(18 + sinkFpm / 26 + Math.abs(plane.roll) * 26, 18, 100);
  plane.hull = clamp(plane.hull - damage, 0, 100);
  plane.y = floorY + 6;
  plane.vs = Math.abs(plane.vs) * 0.25;
  plane.speed *= 0.55;
  audio.clunk();
  burst(plane.x, plane.y, plane.z, '#ffb36b', 34);
  if (plane.hull <= 0) {
    endSortie(false, 'The Emberwing is down', [
      'The harbour launch is already on its way.',
      'Everyone walks away; the mail gets a boat ride.',
    ]);
  } else {
    toast(`Hard arrival — hull ${Math.round(plane.hull)}%`);
  }
}

// ---- Sortie goals ----------------------------------------------------------
function stepGoals(dt) {
  const plane = state.plane;
  const mission = state.mission;
  // Ring gates: crossing the ring's plane within its radius counts, and
  // how close to the centre decides the bonus.
  if (state.done < mission.rings.length) {
    const ring = mission.rings[state.done];
    const side = Math.sign((plane.z - ring.z) * Math.cos(plane.heading)
      + (plane.x - ring.x) * Math.sin(plane.heading));
    const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (dist < ring.radius * 1.25 && state.prevRingSide !== 0 && side !== state.prevRingSide) {
      const centreFrac = 1 - clamp(dist / ring.radius, 0, 1);
      const points = Math.round(90 + centreFrac * 110);
      state.score += points;
      state.done++;
      audio.gate(centreFrac > 0.62);
      burst(ring.x, ring.y, ring.z, centreFrac > 0.62 ? '#ffd98a' : '#bfe9ff', 30);
      toast(centreFrac > 0.62
        ? `Gate ${ring.n} — dead centre! +${points}`
        : `Gate ${ring.n} threaded +${points}`);
      state.prevRingSide = 0;
      checkSortieComplete();
    } else {
      state.prevRingSide = side;
    }
  }
  // Falling crates: parachute descent with wind drift and sway.
  for (const crate of state.crates) {
    if (crate.landed) continue;
    crate.vy = Math.max(crate.vy - 9.8 * dt, -7.5);
    crate.y += crate.vy * dt;
    crate.x += (crate.vx + 3.4) * dt;
    crate.z += crate.vz * dt;
    crate.vx *= (1 - dt * 0.7);
    crate.vz *= (1 - dt * 0.7);
    const gy = Math.max(groundHeight(crate.x, crate.z), 0);
    if (crate.y <= gy + 2) {
      crate.y = gy + 2;
      crate.landed = true;
      settleCrate(crate);
    }
  }
  // Particles (gate sparkle, touchdown dust, delivery confetti).
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 5.5 * dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
}

function dropCrate() {
  const plane = state.plane;
  if (state.mission.id !== 'cargo') { toast('No cargo aboard on this sortie'); return; }
  if (state.cratesLeft <= 0) { toast('Cargo bay empty — R restarts the sortie'); audio.miss(); return; }
  if (plane.onGround) { toast('You are on the ground. The mail prefers altitude.'); return; }
  state.cratesLeft--;
  state.crates.push({
    x: plane.x, y: plane.y - 6, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.514 * 0.55,
    vz: Math.cos(plane.heading) * plane.speed * 0.514 * 0.55,
    vy: Math.min(plane.vs, 0),
    landed: false, seed: Math.random() * 10,
  });
  audio.drop();
  toast(`Crate away — ${state.cratesLeft} left aboard`);
}

function settleCrate(crate) {
  const mission = state.mission;
  const pad = mission.pads[state.done];
  if (!pad) return;
  const dist = Math.hypot(crate.x - pad.x, crate.z - pad.z);
  if (dist <= pad.radius) {
    const points = Math.round(150 + (1 - dist / pad.radius) * 130);
    state.score += points;
    state.done++;
    audio.delivery();
    burst(pad.x, pad.y + 14, pad.z, '#7be495', 36);
    toast(`Delivered to ${pad.label} — ${Math.round(dist)} m from the bullseye +${points}`);
    checkSortieComplete();
  } else {
    audio.miss();
    burst(crate.x, crate.y + 6, crate.z, '#d8c9ae', 16);
    toast(`Crate down ${Math.round(dist)} m short of ${pad.label} — ${state.cratesLeft} left`);
    if (state.cratesLeft <= 0 && state.done < mission.pads.length) {
      endSortie(false, 'Out of crates', [
        `${state.done} of ${mission.pads.length} villages got their mail.`,
        'The rest will have to wait for the bridge.',
      ]);
    }
  }
}

function checkSortieComplete() {
  const mission = state.mission;
  const goals = mission.rings.length + mission.pads.length;
  if (mission.id === 'landing') return; // ends on touchdown instead
  if (state.done < goals) return;
  const timeBonus = Math.max(0, Math.round((mission.parSeconds - state.elapsed) * 2.2));
  const hullBonus = Math.round(state.plane.hull * 1.4);
  const fuelBonus = Math.round(state.plane.fuel * 0.8);
  state.score += timeBonus + hullBonus + fuelBonus;
  const { grade, word } = gradeFor(state.score);
  endSortie(true, mission.id === 'rings' ? 'All eight gates!' : 'Every village served!', [
    `Time ${formatClock(state.elapsed)} (par ${formatClock(mission.parSeconds)}) · bonus +${timeBonus}`,
    `Hull ${Math.round(state.plane.hull)}% · fuel ${Math.round(state.plane.fuel)}% · score ${Math.round(state.score)}`,
  ], grade, word);
}

function finishLanding(touch) {
  const gates = state.done;
  const score = landingScore(touch) + gates * 60
    + Math.max(0, Math.round((state.mission.parSeconds - state.elapsed) * 1.2));
  state.score = score;
  const { grade, word } = gradeFor(score);
  endSortie(true, 'Down and rolling on 36', [
    landingVerdict(landingScore(touch)),
    `Touchdown ${Math.round(touch.sinkFpm)} fpm · ${Math.round(touch.speedKt)} kt · ${Math.abs(Math.round(touch.centrelineM))} m off centreline · score ${score}`,
  ], grade, word);
}

function endSortie(won, headline, lines, grade, word) {
  if (state.mode === 'debrief') return;
  const g = grade || gradeFor(state.score).grade;
  const w = word || gradeFor(state.score).word;
  state.debrief = { won, headline, lines, grade: g, word: w };
  state.mode = 'debrief';
  if (won) {
    audio.fanfare();
    const prev = state.best[state.mission.id];
    if (!prev || state.score > prev.score) {
      state.best[state.mission.id] = { score: Math.round(state.score), grade: g };
      saveBest();
    }
  }
}

function formatClock(seconds) {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function burst(x, y, z, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 6 + Math.random() * 26;
    state.particles.push({
      x, y, z, colour,
      vx: Math.cos(a) * sp, vz: Math.sin(a) * sp,
      vy: 4 + Math.random() * 18,
      life: 0.9 + Math.random() * 0.9,
    });
  }
}

// ---- Rendering ---------------------------------------------------------------
function drawParticles(ctx2, cam) {
  for (const p of state.particles) {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
    const cz = dx * sinH + dz * cosH;
    if (cz < 8) continue;
    const cx = dx * cosH - dz * sinH;
    const sx = VIEW.width / 2 + (cx / cz) * cam.focal;
    const sy = VIEW.height / 2 - (dy / cz) * cam.focal;
    const r = clamp((cam.focal / cz) * 2.6, 1.2, 7);
    ctx2.globalAlpha = clamp(p.life, 0, 1);
    ctx2.beginPath(); ctx2.arc(sx, sy, r, 0, Math.PI * 2);
    ctx2.fillStyle = p.colour; ctx2.fill();
  }
  ctx2.globalAlpha = 1;
}

function render() {
  const plane = state.plane;
  const cam = makeCamera(plane, state.camera);
  drawSky(ctx, cam, state.dusk, state.time);
  drawGround(ctx, cam, state.dusk);
  // Goals far-to-near so nearer rings draw over farther ones.
  const goals = [];
  state.mission.rings.forEach((ring, i) => goals.push({
    kind: 'ring', item: ring, i,
    dist: Math.hypot(ring.x - cam.x, ring.z - cam.z),
  }));
  state.mission.pads.forEach((pad, i) => goals.push({
    kind: 'pad', item: pad, i,
    dist: Math.hypot(pad.x - cam.x, pad.z - cam.z),
  }));
  goals.sort((a, b) => b.dist - a.dist);
  for (const g of goals) {
    const s = g.i < state.done ? 'done' : g.i === state.done ? 'next' : 'later';
    if (g.kind === 'ring') drawRing(ctx, cam, g.item, s, state.time);
    else drawPad(ctx, cam, g.item, s, state.time);
  }
  for (const crate of state.crates) drawCrate(ctx, cam, crate, state.time);
  drawParticles(ctx, cam);
  if (state.camera === 'cockpit' && state.mode !== 'title') {
    drawCockpit(ctx, plane, state.time, state.dusk);
  } else {
    drawAircraftChase(ctx, plane, state.time);
  }
  if (state.mode === 'title') drawTitle(ctx, state, state.time);
  else if (state.mode === 'briefing') { drawHud(ctx, state); drawBriefing(ctx, state); }
  else if (state.mode === 'debrief') { drawHud(ctx, state); drawDebrief(ctx, state); }
  else if (state.mode === 'paused') { drawHud(ctx, state); drawPause(ctx, state); }
  else drawHud(ctx, state);
}

// Title-screen autopilot: a gentle harbour circuit behind the menu, so
// the first thing a pilot sees is the valley in motion.
function stepTitleFlight(dt) {
  const plane = state.plane;
  state.time += dt;
  plane.heading = wrapAngle(plane.heading + dt * 0.055);
  plane.roll = lerp(plane.roll, 0.34, dt * 1.5);
  plane.pitch = lerp(plane.pitch, 0.03 + Math.sin(state.time * 0.4) * 0.03, dt * 1.5);
  plane.speed = lerp(plane.speed, 122, dt);
  plane.throttle = 0.66;
  plane.x += Math.sin(plane.heading) * plane.speed * 0.514 * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * 0.514 * dt;
  plane.y = lerp(plane.y, 380 + Math.sin(state.time * 0.3) * 46, dt * 0.8);
  plane.vs = Math.cos(state.time * 0.3) * 4;
  // Keep the circuit over the harbour bowl.
  const d = Math.hypot(plane.x + 300, plane.z - 200);
  if (d > 2100) {
    const home = Math.atan2(-300 - plane.x, 200 - plane.z);
    plane.heading += wrapAngle(home - plane.heading) * dt * 0.6;
  }
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  if (state.mode === 'flying') {
    state.time += dt;
    state.elapsed += dt;
    stepFlight(dt);
    stepGoals(dt);
  } else if (state.mode === 'title' || state.mode === 'briefing') {
    stepTitleFlight(dt);
    audio.update(state.plane, false);
  } else if (state.mode === 'debrief') {
    state.time += dt;
    // Roll out gently behind the debrief card.
    const plane = state.plane;
    if (plane.onGround && plane.speed > 0) {
      plane.speed = Math.max(0, plane.speed - 14 * dt);
      plane.x += Math.sin(plane.heading) * plane.speed * 0.514 * dt;
      plane.z += Math.cos(plane.heading) * plane.speed * 0.514 * dt;
    }
    audio.update(plane, false);
  }
  render();
  requestAnimationFrame(frame);
}

// ---- Screenshot poses --------------------------------------------------------
// ?shot=cover|cockpit|cargo|landing freezes a composed, honest frame of
// the real game for the entry screenshots (the kit's shots.json pattern).
function applyShotPose(name) {
  const poses = {
    cover: () => {
      state.mission = MISSIONS[0]; state.dusk = false; state.camera = 'chase';
      state.plane = Object.assign(freshPlane(MISSIONS[0]),
        { x: -90, y: 325, z: -1620, heading: 0.06, pitch: 0.05, roll: -0.28, speed: 126, throttle: 0.68, gear: 0 });
      state.done = 0; state.elapsed = 24; state.score = 0; state.mode = 'flying';
    },
    cockpit: () => {
      state.mission = MISSIONS[2]; state.dusk = true; state.camera = 'cockpit';
      state.plane = Object.assign(freshPlane(MISSIONS[2]),
        { x: 30, y: 330, z: -1980, heading: -0.02, pitch: -0.07, roll: 0.08, speed: 96, throttle: 0.44, gear: 1, gearTarget: 1, flaps: true, vs: -2.6 });
      state.done = 2; state.elapsed = 96; state.score = 240; state.mode = 'flying';
    },
    cargo: () => {
      state.mission = MISSIONS[1]; state.dusk = false; state.camera = 'chase';
      state.plane = Object.assign(freshPlane(MISSIONS[1]),
        { x: -990, y: 365, z: -470, heading: 0.05, pitch: 0.01, roll: 0.20, speed: 104, throttle: 0.58 });
      state.done = 0; state.elapsed = 41; state.score = 0; state.cratesLeft = 6;
      state.crates = [{ x: -962, y: 298, z: -215, vx: 4, vz: 16, vy: -7, landed: false, seed: 2.4 }];
      state.mode = 'flying';
    },
    landing: () => {
      state.mission = MISSIONS[2]; state.dusk = true; state.camera = 'chase';
      state.plane = Object.assign(freshPlane(MISSIONS[2]),
        { x: 24, y: 120, z: -980, heading: -0.02, pitch: 0.06, roll: -0.08, speed: 88, throttle: 0.38, gear: 1, gearTarget: 1, flaps: true, vs: -3.1 });
      state.done = 2; state.elapsed = 118; state.score = 240; state.mode = 'flying';
    },
  };
  if (poses[name]) {
    poses[name]();
    state.time = 12.5;
    render();
    return true;
  }
  return false;
}

const params = new URLSearchParams(location.search);
if (!applyShotPose(params.get('shot'))) {
  requestAnimationFrame(frame);
} else {
  // One still frame is the screenshot; keep rendering the frozen pose so
  // headless capture always lands on a painted canvas.
  render();
}
