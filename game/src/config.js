// Emberwing Courier — shared constants for the Skyharbor courier plane.
// One small twin-prop, three sorties, one very patient harbour town below.

export const VIEW = { width: 1280, height: 720, horizon: 318 };
export const WORLD = {
  // The playable valley is a soft-edged square; past the rim the wind
  // politely turns you home instead of ending the sortie.
  rim: 5200,
  seaLevel: 0,
  runway: { x: 0, z: 0, heading: 0, length: 1150, width: 64 },
  townName: 'SKYHARBOR',
};

export const PLANE = {
  name: 'Emberwing',
  callsign: 'EMBER-7',
  stallSpeed: 58,          // knots, flaps up
  stallSpeedFlaps: 44,
  maxSpeed: 215,
  cruiseThrottle: 0.62,
  fuelCapacity: 100,
  hullCapacity: 100,
};

export const KEYS_HELP = [
  ['← → / A D', 'bank and turn'],
  ['↑ ↓ / W S', 'pitch (stick feel, invert in pause)'],
  ['Shift / Ctrl', 'throttle up / down'],
  ['Mouse', 'hold and drag to steer, wheel = throttle'],
  ['Space', 'drop cargo crate'],
  ['F / G / B', 'flaps / landing gear / wheel brake'],
  ['C', 'chase ⇄ cockpit camera'],
  ['1 · 2 · 3', 'Ring Run · Cargo Drop · Dusk Landing'],
  ['P / M / R', 'pause / mute / restart sortie'],
];

export const PALETTE = {
  skyTop: '#2e6db4', skyMid: '#7db8dd', skyLow: '#f6d9a8',
  duskTop: '#33406e', duskMid: '#b4627a', duskLow: '#ffb36b',
  sea: '#2b7d9e', seaDeep: '#1d5d7d',
  fieldA: '#7fae56', fieldB: '#a9bd5f', fieldC: '#d9c27a', fieldD: '#5d9455',
  rock: '#7d7468', snow: '#f4f7f7', sand: '#e8d29b',
  ink: '#10233a', cream: '#fff4dc', ember: '#ff8a3c', emberHot: '#ffc46b',
  hud: '#bfe9ff', hudDim: 'rgba(160,215,255,.55)', good: '#7be495', warn: '#ffd166', bad: '#ff7b72',
};

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDeg(rad) {
  const d = Math.round(((rad * 180) / Math.PI + 360) % 360);
  return d === 0 ? 360 : d;
}
export function compassPoint(deg) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(deg / 45) % 8];
}
// Deterministic hash noise so the valley is the same every visit and in
// every screenshot; the game never rolls dice for its geography.
export function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
