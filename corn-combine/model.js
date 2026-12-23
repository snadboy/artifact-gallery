// One ear's trip through the combine. Everything drawn is a pure function of real time t, in seconds
// since the plant's foot reached the row unit. World units are 2 cm: x runs front to back, y toward
// the viewer, z up. The machine stands still and the field moves through it.
export const V = 89.4;                       // 4 mph
export const SPACING = 7.62;                 // plants 6 inches apart
export const DT = SPACING / V;
export const ROW = 38;                       // rows 30 inches apart; the followed row is y = 38
export const TALL = 122, EAR_AT = 48, EAR_LEN = 10;
export const DECK = { x0: -152, x1: -95, z0: 15, z1: 34 };
export const PULL = 250;                     // how fast the rolls draw a stalk down
export const ROTOR = { x0: 40, x1: 168, z: 100, r: 18, cage: 20.6 };
export const TRACK = 19.6;                   // where the crop rides, between rotor and concave
export const RPM = 425;
export const SHOE = { x0: 64, x1: 172, chaffer: 60, sieve: 50, pan: 40 };
export const ELEV = { x: 40, y: 36, z0: 24, z1: 164 };
export const TANK = { x0: 52, x1: 138, y0: -34, y1: 3, z0: 128, z1: 172 };

export const panZ = (x) => mix(26.6, SHOE.pan + 2.4, clamp((x - 34) / (SHOE.x1 - 38)));
export const HEAP = { x: 90, y: -14 };

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const deckZ = (x) => mix(DECK.z0, DECK.z1, clamp((x - DECK.x0) / (DECK.x1 - DECK.x0)));

export const pulled = (t) => Math.max(0, t - 0.03) * PULL;
export const footX = (t) => DECK.x0 + V * t;
// The ear snaps when its butt, riding down with the stalk, meets the deck plates.
export const SNAP = (() => { let t = 0; while (EAR_AT - pulled(t) > deckZ(footX(t)) + 0.6) t += 0.0005; return t; })();

const CHAIN = 100, END = SNAP + (DECK.x1 - footX(SNAP)) / CHAIN;
export const T = { end: END, trough: END + 0.1, mid: END + 0.62, mouth: END + 0.82, rotor: 2.3, out: 4.2 };
export const rotorX = (t) => mix(ROTOR.x0, ROTOR.x1, (t - T.rotor) / (T.out - T.rotor));
export const rotorT = (x) => mix(T.rotor, T.out, (x - ROTOR.x0) / (ROTOR.x1 - ROTOR.x0));
export const rotorA = (t) => -Math.PI / 2 - (t - T.rotor) * 2 * Math.PI * 1.9;   // the crop turns far slower than the rotor
const FLOOR = [[-58, 33], [38, 82]];

export const huskOff = (t) => t < SNAP ? 0 : t < T.rotor ? 0.13 * ease((t - SNAP) / 0.05) : clamp(0.13 + 0.87 * (rotorX(t) - 44) / 34);
export const shed = (t) => t < T.rotor ? 0 : clamp((rotorX(t) - 62) / 48);
export const broken = (t) => ease((t - rotorT(112)) / 0.12);

const v3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
// Position, long axis (butt to tip) and roll of an ear at time t; seed varies its neighbours.
export function ear(t, seed = 0) {
  const j = hash(seed + 3) - 0.5, k = hash(seed + 9) - 0.5, st = { husk: huskOff(t), shed: shed(t), broken: broken(t), spin: seed };
  const hang = [-0.25, 0.42, 0.87];
  if (t < SNAP) return { ...st, at: [footX(t) - 1.2, ROW + 2.6, EAR_AT - pulled(t) + 4.4], axis: hang, where: "stalk" };
  if (t < T.end) {
    const x = footX(SNAP) - 1.2 + CHAIN * (t - SNAP), fall = ease((t - SNAP) / 0.09), z = deckZ(x);
    return { ...st, at: [x, ROW + mix(2.6, 3 * j, fall), z + mix(5, 1.9, fall) + 2.4 * Math.sin(Math.PI * fall)], axis: v3(hang, [0.9, 0.3 + k * 0.6, 0.32], fall), where: "deck", spin: seed + fall * 2 };
  }
  const a = [DECK.x1 + 2, ROW + 3 * j, DECK.z1 + 2], b = [-88, ROW - 1, 29], c = [-88, 6 + 10 * j, 29], d = [-58, 9 * k, 34.6], e = [38, 9 * k, 83];
  if (t < T.trough) { const f = (t - T.end) / (T.trough - T.end); const p = v3(a, b, f); p[2] += 3 * Math.sin(Math.PI * f); return { ...st, at: p, axis: v3([0.9, 0.3, 0.32], [0.3, 1, 0], f), where: "auger" }; }
  if (t < T.mid) { const f = (t - T.trough) / (T.mid - T.trough); const p = v3(b, c, f); p[2] += 0.8 * Math.sin(f * 14 + seed); return { ...st, at: p, axis: [0.3 + j, 1, 0.15 * k], where: "auger", spin: seed + f * 9 }; }
  if (t < T.mouth) { const f = (t - T.mid) / (T.mouth - T.mid); return { ...st, at: v3(c, d, f), axis: v3([0.3, 1, 0], [0.88, k, 0.46], f), where: "auger", spin: seed + 9 }; }
  if (t < T.rotor) { const f = (t - T.mouth) / (T.rotor - T.mouth); return { ...st, at: v3(d, e, f), axis: [0.88, k * 0.8, 0.46], where: "feeder", spin: seed + 9 }; }
  if (t < T.out) {
    const A = rotorA(t) + j * 1.2, r = mix(ROTOR.r - 3, TRACK, ease((rotorX(t) - ROTOR.x0) / 10));
    return { ...st, at: [rotorX(t), r * Math.cos(A), ROTOR.z + r * Math.sin(A)], angle: A, axis: [1, -0.35 * Math.sin(A), 0.35 * Math.cos(A)], where: "rotor", spin: seed + (t - T.rotor) * 26 };
  }
  // Out of the rotor, down through the spreader, onto the stubble.
  const f = t - T.out, x = ROTOR.x1 + 60 * f + 14 * j, z = Math.max(1, 88 - 245 * f * f - 25 * f);
  return { ...st, at: [z > 1 ? x : ROTOR.x1 + 60 * 0.55 + 14 * j + V * (f - 0.55), 26 * k, z], axis: [Math.cos(f * 9 + seed), Math.sin(seed), Math.sin(f * 9 + seed) * (z > 1 ? 1 : 0)], where: "out", spin: seed };
}

// A kernel: off the cob, through the concave, down both sieves, along the pan and up the elevator.
export function kernel(i, seed, t) {
  const h = (n) => hash(seed * 31.7 + i * 7.13 + n), x0 = mix(63, 110, h(1)), t0 = rotorT(x0);
  let u = t - t0;
  if (u < 0) return null;
  const A = -Math.PI / 2 + (h(2) - 0.5) * 2, r = ROTOR.cage + 0.6, y0 = r * Math.cos(A), z0 = ROTOR.z + r * Math.sin(A);
  const drop = Math.sqrt((z0 - SHOE.chaffer - 0.6) / 245), dx = 4 + 8 * h(3), x1 = Math.max(SHOE.x0 + 3, x0 + dx * 0.4), y1 = y0 * 0.8 + 5 * (h(4) - 0.5);
  if (u < drop) return [mix(x0, x1, u / drop), mix(y0, y1, u / drop), z0 - 245 * u * u, 0];
  u -= drop; const walk = 0.12 + 0.2 * h(5), x2 = x1 + dx;
  if (u < walk) return [mix(x1, x2, u / walk), y1, SHOE.chaffer + 0.8 + 1.2 * Math.abs(Math.sin(u * 40)), 1];
  u -= walk; const d2 = 0.19;
  if (u < d2) return [x2, y1, mix(SHOE.chaffer, SHOE.sieve, (u / d2) ** 2), 1];
  u -= d2; const w2 = 0.05 + 0.12 * h(6);
  if (u < w2) return [x2 + 3 * u / w2, y1, SHOE.sieve + 0.7, 2];
  u -= w2;
  if (u < d2) return [x2 + 3, y1, mix(SHOE.sieve, panZ(x2 + 3) + 0.6, (u / d2) ** 2), 2];
  u -= d2; const slide = 0.35 + Math.abs(x2 - ELEV.x) / 110, low = [ELEV.x - 3 + 4 * h(7), 28];
  if (u < slide) { const f = u / slide; return [mix(x2 + 3, low[0], f), y1, panZ(mix(x2 + 3, low[0], f)) + 0.6, 3]; }
  u -= slide; const cross = 0.45;
  if (u < cross) return [low[0], mix(y1, ELEV.y, u / cross), low[1], 3];
  u -= cross; const lift = 2.4;
  if (u < lift) return [ELEV.x + 5.5 * (h(8) - 0.5), ELEV.y, mix(ELEV.z0 + 3, ELEV.z1 + 1, u / lift), 4];
  u -= lift; const pour = 0.4 + 0.15 * h(9), to = [HEAP.x + 34 * (h(10) - 0.5), 22 * (h(11) - 0.5) + HEAP.y];
  if (u < pour) { const f = u / pour; return [mix(ELEV.x, to[0], f), mix(ELEV.y, to[1], f), mix(ELEV.z1 + 1, 156, f * f) + 14 * f * (1 - f), 5]; }
  return [to[0], to[1], 156 - Math.hypot(to[0] - HEAP.x, to[1] - HEAP.y) * 0.42, 6];
}

// A strip of husk, once torn loose. Most ride the rotor to the end; light bits fall to the sieves and blow out.
export function husk(i, seed, t) {
  const h = (n) => hash(seed * 17.3 + i * 5.9 + n), x0 = 44 + (34 * (i + 0.6)) / 8, t0 = rotorT(x0);
  let u = t - t0;
  if (u < 0 || i === 0) return null;
  const turn = u * 9 + h(1) * 6;
  if (h(2) < 0.3) {
    const x1 = x0 + 12 + 20 * h(3), t1 = rotorT(x1) - t0;
    if (u >= t1) {
      u -= t1; const y = 16 * (h(4) - 0.5), z = Math.max(SHOE.chaffer + 3 + 2 * h(5), 78 - 60 * u), x = x1 + 95 * u;
      if (x < SHOE.x1 + 4) return { at: [x, y, z], turn, where: "air" };
      const f = (x - SHOE.x1 - 4) / 95; return f > 0.45 ? null : { at: [x, y, z - 150 * f * f], turn, where: "air" };
    }
  }
  const at = t0 + u * 1.15;
  if (at < T.out) { const A = rotorA(at) + h(6) * 2; return { at: [rotorX(at), TRACK * Math.cos(A), ROTOR.z + TRACK * Math.sin(A)], angle: A, turn, where: "rotor" }; }
  const f = at - T.out, z = 92 - 20 * f - 170 * f * f;
  return z < 2 ? null : { at: [ROTOR.x1 + (45 + 40 * h(7)) * f, 40 * (h(8) - 0.5) * Math.min(1, f * 2), z], turn, where: "air" };
}

// Playback: each step covers a stretch of real time, stretched to so many seconds on screen.
export const STEPS = [
  { id: "field", from: -0.62, to: -0.02, secs: 6 },
  { id: "pull", from: -0.02, to: SNAP - 0.004, secs: 6 },
  { id: "snap", from: SNAP - 0.004, to: SNAP + 0.17, secs: 7 },
  { id: "gather", from: SNAP + 0.17, to: T.mid, secs: 8 },
  { id: "feeder", from: T.mid, to: T.rotor, secs: 6 },
  { id: "husk", from: T.rotor, to: rotorT(78), secs: 9 },
  { id: "shell", from: rotorT(78), to: rotorT(112), secs: 9 },
  { id: "clean", from: rotorT(112), to: 4.05, secs: 9 },
  { id: "out", from: 4.05, to: 4.85, secs: 7 },
  { id: "tank", from: 4.85, to: 9.3, secs: 10 },
];
{ let p = 0; for (const s of STEPS) { s.p0 = p; p += s.secs; s.p1 = p; s.slow = s.secs / (s.to - s.from); } }
export const TOTAL = STEPS[STEPS.length - 1].p1;
export const stepAt = (p) => { let i = STEPS.length - 1; while (i > 0 && STEPS[i].p0 > p) i--; return i; };
export const timeAt = (p) => { const s = STEPS[stepAt(p)]; return mix(s.from, s.to, clamp((p - s.p0) / s.secs)); };
// Shafts turn at their true rate for the slow motion, but never so fast on screen that they strobe.
export function shaft(rate, p, cap = 4) {
  let a = 0;
  for (const s of STEPS) { if (p <= s.p0) break; a += Math.min(cap, rate / s.slow) * (Math.min(p, s.p1) - s.p0); }
  return a;
}
