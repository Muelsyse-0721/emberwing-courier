// Three sorties for the Skyharbor courier run. Each is a complete little
// contract: a start, a chain of goals, a clock, and a grade at the end.
import { groundHeight } from './terrain.js';

function ring(n, x, y, z) {
  return { n, x, y, z, radius: 62, groundY: Math.max(groundHeight(x, z), 0) };
}
function pad(n, x, z, label) {
  return { n, x, z, y: Math.max(groundHeight(x, z), 2), radius: 88, label };
}

export const MISSIONS = [
  {
    id: 'rings',
    key: '1',
    title: 'Ring Run',
    subtitle: 'Thread eight harbour gates against the clock',
    dusk: false,
    briefing: [
      'The regatta committee wants a show: eight glowing gates',
      'over the harbour, the fields and the ridge road.',
      'Fly through each numbered ring in order. Clean centres',
      'pay bonus seconds; the clock is always running.',
    ],
    start: { x: 0, y: 330, z: -1750, heading: 0, speed: 118, throttle: 0.66 },
    rings: [
      ring(1, 0, 320, -950),
      ring(2, -620, 360, -180),
      ring(3, -1250, 300, 620),
      ring(4, -520, 430, 1420),
      ring(5, 560, 520, 1750),
      ring(6, 1420, 610, 980),
      ring(7, 1750, 560, -160),
      ring(8, 760, 380, -1050),
    ],
    pads: [],
    crates: 0,
    parSeconds: 150,
    goalText: (s) => `Gate ${Math.min(s.done + 1, 8)} of 8 — fly through the amber ring`,
  },
  {
    id: 'cargo',
    key: '2',
    title: 'Cargo Drop',
    subtitle: 'Parachute the mail to four valley pads',
    dusk: false,
    briefing: [
      'Four villages are waiting on the morning mail and the',
      'road bridge is out. Line up over each amber pad, mind',
      'your speed and the wind, and press SPACE to drop.',
      'A crate that lands in the circle is a delivery made.',
    ],
    start: { x: -300, y: 460, z: -1900, heading: 0.12, speed: 112, throttle: 0.62 },
    rings: [],
    pads: [
      pad(1, -980, 260, 'Harbour post'),
      pad(2, 720, 1180, 'Mill farm'),
      pad(3, 1680, 260, 'Ridge lookout'),
      pad(4, 260, -1380, 'South ferry'),
    ],
    crates: 7,
    parSeconds: 240,
    goalText: (s) => `Pad ${Math.min(s.done + 1, 4)} of 4 — SPACE drops a crate (${s.cratesLeft} aboard)`,
  },
  {
    id: 'landing',
    key: '3',
    title: 'Dusk Landing',
    subtitle: 'Bring her home to runway 36 as the lights come on',
    dusk: true,
    briefing: [
      'Last light over the harbour and the Emberwing is coming',
      'home heavy. Fly the downwind, turn final for runway 36,',
      'gear down (G), flaps out (F), and grease it on.',
      'Touchdown speed, sink rate and centreline are graded.',
    ],
    start: { x: 1450, y: 520, z: -2350, heading: -0.5, speed: 128, throttle: 0.58 },
    rings: [ring(1, 620, 380, -1750), ring(2, 0, 240, -1250)],
    pads: [],
    crates: 0,
    parSeconds: 210,
    goalText: (s) => (s.done < 2
      ? 'Fly the two approach gates, then line up on runway 36'
      : 'Final approach — gear G, flaps F, land on the centreline'),
  },
];

export function gradeFor(score) {
  if (score >= 920) return { grade: 'S', word: 'Harbour legend' };
  if (score >= 800) return { grade: 'A', word: 'Courier ace' };
  if (score >= 640) return { grade: 'B', word: 'Steady hand' };
  if (score >= 460) return { grade: 'C', word: 'Got it there' };
  return { grade: 'D', word: 'The mail survived. Mostly.' };
}

// Landing quality from the touchdown numbers, 0..1000.
export function landingScore(touch) {
  let score = 1000;
  score -= Math.max(0, touch.sinkFpm - 120) * 0.55;      // firm arrivals cost
  score -= Math.max(0, touch.speedKt - 78) * 7;          // hot arrivals cost
  score -= Math.abs(touch.centrelineM) * 6.5;            // wandering costs
  score -= Math.abs(touch.headingErrDeg) * 9;            // crabbing costs
  if (!touch.gearDown) score -= 420;
  if (touch.bounced) score -= 130;
  return Math.max(60, Math.round(score));
}

export function landingVerdict(score) {
  if (score >= 900) return 'A greaser. The harbourmaster applauds.';
  if (score >= 760) return 'Smooth and on the numbers.';
  if (score >= 580) return 'Firm, but she is down and rolling.';
  if (score >= 380) return 'That arrival will be talked about.';
  return 'Any landing you walk away from…';
}
