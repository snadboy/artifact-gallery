// The servo beam: every part of the drawing, in world units (x along the beam, y toward the viewer, z up).
import * as k from "./iso-kit.js";
import { RAIL, GAIN_MIN, GAIN_MAX } from "./model.js";

export const WIDTH = 760, HEIGHT = 520;
const PLATE = { x: -134, y: -58, w: 268, d: 118, r: 8 };
const PLATE_H = 12, FOOT_H = 5;
const PIVOT = [-104, 34];              // x, z of the hinge: 0 V
const OUT_X = 56, ARM = OUT_X - PIVOT[0];
const UNIT = 7;                        // world units per volt, the same on every scale
const TOWER = { x: 42, y: -38, w: 36, d: 16, r: 2 };
const TOWER_TOP = PIVOT[1] + RAIL * UNIT + 12;
const BOX = { x: 30, y: -44, w: 86, d: 86, r: 5 };
const BOX_H = 21;
const DIAL = [95, -8], DIAL_R = 15, DIAL_TOP = BOX_H + 7;
const LAMP = [101, -35];
const POST_Y = 35, POST_TOP = PIVOT[1] + 5 * UNIT + 14;
const RAILS = [18, 36];
const STATION_H = 8;

export const tapX = (gain) => PIVOT[0] + ARM / gain;
export const gainAt = (x) => ARM / (x - PIVOT[0]);
export const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [60, -30, TOWER_TOP + 10]], WIDTH, HEIGHT, { pad: 38, azimuth: 60 });

const S = k.solidSvg, L = k.lineSvg, D = k.dotsSvg;
const at = (x, y, z) => k.iso([x, y, z], P);
const byDepth = (points) => [...points].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
const slab = (x, y, w, d, r, z, h, style = {}, bevel = 0, steps = 4) =>
  S(k.slabOf({ x, y, w, d, r }, z, h, P, steps, bevel), { tone: "mid", ...style });
const can = (x, y, r, z, h, style = {}, steps = 28, bevel = 0) =>
  S(k.cylinder(x, y, r, z, h, P, steps, bevel), { tone: "mid", ...style });
const screws = (points, z, r = 0) =>
  (r ? L(points.map(([x, y]) => k.ring(x, y, r, z, P, 16)).join(""), { tone: "lo" }) : "") +
  D(points.map(([x, y]) => at(x, y, z)), { size: 0.7 });

// A convex outline in the x-z plane, extruded along y. The kit only extrudes upward.
function sidePrism(outline, y0, y1) {
  const signed = outline.reduce((sum, [x, z], i) => { const [u, w] = outline[(i + 1) % outline.length]; return sum + x * w - u * z; }, 0);
  const ring = signed > 0 ? outline : [...outline].reverse();
  const n = ring.length, a = (60 * Math.PI) / 180;
  const near = ring.map(([x, z]) => at(x, y1, z)), far = ring.map(([x, z]) => at(x, y0, z));
  const normal = ring.map(([x, z], i) => { const [u, w] = ring[(i + 1) % n], l = Math.hypot(u - x, w - z) || 1; return [(w - z) / l, -(u - x) / l]; });
  const seen = normal.map(([nx, nz]) => nx * Math.cos(a) * Math.cos(Math.PI / 6) + nz * 0.5 > 1e-6);
  const shades = ["", "", "", k.pathOf(near, true)];
  let top = "", outer = "", crease = "", fill = k.pathOf(near, true);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, before = (i + n - 1) % n;
    if (seen[i]) {
      const face = k.pathOf([near[i], near[j], far[j], far[i]], true);
      fill += face;
      if (normal[i][1] > 0.55) top += face; else shades[normal[i][1] > 0 ? 1 : 0] += face;
      outer += k.pathOf([far[i], far[j]]);
      crease += k.pathOf([near[i], near[j]]);
    } else outer += k.pathOf([near[i], near[j]]);
    if (seen[i] !== seen[before]) outer += k.pathOf([near[i], far[i]]);
  }
  return { fill, shades, top, crease, outline: outer };
}
const roundIn = (x, z, r, steps = 28) => Array.from({ length: steps }, (_, i) => {
  const t = (i / steps) * Math.PI * 2; return [x + r * Math.cos(t), z + r * Math.sin(t)]; });
const pin = (x, z, r, y0, y1, style = {}) => S(sidePrism(roundIn(x, z, r, 24), y0, y1), { tone: "mid", crease: "lo", ...style });
const faceRing = (x, z, r, y) => k.pathOf(roundIn(x, z, r).map(([u, w]) => at(u, y, w)), true);
const zOf = (volts) => PIVOT[1] + volts * UNIT;

function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 20)))
    out.push(can(x, y, 7, -PLATE_H - FOOT_H, 1.6, { tone: "lo" }), can(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6));
  out.push(slab(PLATE.x, PLATE.y, PLATE.w, PLATE.d, PLATE.r, -PLATE_H, PLATE_H, { inner: L(k.sideSeam(PLATE, -9, P, 8), { tone: "faint" }) }, 1.6, 8));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 4), 0, P), { tone: "faint" }));
  out.push(screws(k.corners(PLATE, 10), 0, 2.2));
  // Ruler: distance from the hinge, a long tick where the gain is a whole number.
  const strip = { x: PIVOT[0] - 4, y: 47, w: 106, d: 7, r: 1 };
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "lo" }));
  const minor = [], major = [];
  for (let x = PIVOT[0]; x <= strip.x + strip.w - 4; x += 4) minor.push(k.lineOnTop([x, 47], [x, 49], 0.6, P));
  for (const gain of [2, 3, 4, 5]) major.push(k.lineOnTop([tapX(gain), 47], [tapX(gain), 54], 0.6, P));
  out.push(L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "hi" }));
  // Label plate.
  const label = { x: 60, y: 46, w: 40, d: 9, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 4), { tone: "lo" }), L(k.planOutline(k.insetPlan(label, 1.4), 0.8, P), { tone: "faint" }));
  out.push(L([[48.6, 26], [50.5, 20], [52.4, 23]].map(([y, w]) => k.lineOnTop([66, y], [66 + w, y], 0.8, P)).join(""), { tone: "lo", free: true }));
  out.push(screws([[62.8, 50.5], [97.2, 50.5]], 0.8));
  return out.join("");
}

function rails() {
  const out = [];
  for (const y of RAILS) {
    out.push(slab(-90, y - 2.5, 120, 5, 1, 0, 3, {}, 0.4));
    out.push(D([-82, -50, -18, 14].map((x) => at(x, y, 3)), { size: 0.55 }));
  }
  out.push(slab(-94, 13, 5, 28, 1.2, 0, 7, {}, 0.5), screws([[-91.5, 17], [-91.5, 37]], 7));
  out.push(slab(2, 13, 5, 28, 1.2, 0, 7, {}, 0.5), screws([[4.5, 17], [4.5, 37]], 7));
  return out.join("");
}

function hinge(back) {
  const y = back ? -10 : 6, [x, z] = PIVOT, out = [];
  if (back) {
    out.push(slab(x - 14, -16, 28, 32, 2.5, 0, 5, {}, 0.7), screws([[x - 10, -12], [x + 10, -12], [x - 10, 12], [x + 10, 12]], 5, 1.7));
    out.push(L(k.planOutline({ x: x - 7, y: -3.5, w: 14, d: 7, r: 1 }, 5, P), { tone: "faint" }));
  }
  const cheek = [[x - 9, 5], [x + 9, 5], ...roundIn(x, z, 6.4, 24).slice(0, 13).filter(([, w]) => w >= z)];
  out.push(S(sidePrism(cheek, y, y + 4), { tone: "mid", crease: "lo" }));
  if (back) return out.join("");
  out.push(pin(x, z, 3.4, y + 4, y + 6.4), L(faceRing(x, z, 1.5, y + 6.4), { tone: "lo" }), D([at(x, y + 6.4, z)], { size: 0.7 }));
  out.push(L(faceRing(x - 4.6, 10, 1.2, y + 4) + faceRing(x + 4.6, 10, 1.2, y + 4), { tone: "lo" }));
  out.push(D([at(x - 4.6, y + 4, 10), at(x + 4.6, y + 4, 10)], { size: 0.5 }));
  return out.join("");
}

function rest() {      // holds the beam level when nothing drives it
  return can(8, 0, 6, 0, 2.4) + screws([[8 - 4.3, 0], [8 + 4.3, 0], [8, 4.3]], 2.4) + can(8, 0, 2.6, 2.4, 22, { crease: "none" }) +
    L(k.sideArc(8, 0, 2.6, 9, P, 14) + k.sideArc(8, 0, 2.6, 18, P, 14), { tone: "faint" }) + can(8, 0, 4, 24.4, 3.4) +
    L(k.knurl(8, 0, 4, 24.4, 27.8, 26, P), { tone: "lo" });
}

function box() {
  const out = [slab(BOX.x - 2, BOX.y - 2, BOX.w + 4, BOX.d + 4, 6, 0, 2.4, {}, 0, 6)];
  const front = BOX.y + BOX.d, seams = L(k.sideSeam(BOX, 16, P, 6), { tone: "lo" });
  out.push(slab(BOX.x, BOX.y, BOX.w, BOX.d, BOX.r, 2.4, BOX_H - 2.4, { tone: "hi", crease: "lo", inner: seams }, 1.2, 6));
  // Vents on the front face.
  for (let x = 74; x <= 104; x += 5)
    out.push(L(k.pathOf([[x, 5], [x + 1.6, 5], [x + 1.6, 12.5], [x, 12.5]].map(([u, w]) => at(u, front, w)), true), { tone: "lo" }));
  // Sockets where the two rails enter.
  for (const x of [38, 47])
    out.push(L(faceRing(x, 9, 3, front) + faceRing(x, 9, 1.5, front), { tone: "mid" }), D([at(x, front, 9)], { size: 0.6 }));
  out.push(screws(k.corners(BOX, 5), BOX_H, 1.7));
  // The op-amp symbol, engraved in the lid.
  const tri = [[42, 12], [42, 36], [76, 24]];
  out.push(L(k.onTop(tri, BOX_H, P, true), { tone: "hi" }));
  const lines = [[[36, 18], [42, 18]], [[36, 30], [42, 30]], [[76, 24], [84, 24]]];
  out.push(L(lines.map(([a, b]) => k.lineOnTop(a, b, BOX_H, P)).join(""), { tone: "hi" }));
  out.push(D([[36, 18], [36, 30], [84, 24]].map(([x, y]) => at(x, y, BOX_H)), { size: 1.1, tone: "hi" }));
  const mark = (x, y) => k.lineOnTop([x - 2, y], [x + 2, y], BOX_H, P);
  out.push(L(mark(47.5, 18) + mark(47.5, 30) + k.lineOnTop([47.5, 28], [47.5, 32], BOX_H, P), { tone: "hi", free: true }));
  // Supply terminals.
  for (const y of [19, 31]) {
    out.push(can(104, y, 4, BOX_H, 1.6), can(104, y, 2.8, BOX_H + 1.6, 4.4), L(k.knurl(104, y, 2.8, BOX_H + 1.6, BOX_H + 6, 20, P), { tone: "lo" }));
    out.push(L(k.ring(104, y, 1.2, BOX_H + 6, P, 14), { tone: "lo" }));
  }
  return out.join("");
}

function tower() {
  const z = BOX_H, front = TOWER.y + TOWER.d, out = [];
  out.push(slab(TOWER.x - 4, TOWER.y - 3, TOWER.w + 8, TOWER.d + 14, 2.5, z, 3, {}, 0.5));
  out.push(screws([[TOWER.x - 1, front + 7], [TOWER.x + TOWER.w + 1, front + 7]], z + 3, 1.5));
  out.push(slab(TOWER.x, TOWER.y, TOWER.w, TOWER.d, TOWER.r, z + 3, TOWER_TOP - z - 3, {}, 0.8));
  const line = (x, z0, z1) => k.segment([x, front, z0], [x, front, z1], P);
  out.push(L(line(47, z + 3, TOWER_TOP) + line(65, z + 3, TOWER_TOP), { tone: "faint" }));
  // Output scale, 0 to 10 V.
  const scale = [[68, zOf(0) - 4], [76, zOf(0) - 4], [76, zOf(10) + 4], [68, zOf(10) + 4]];
  out.push(S(sidePrism(scale, front, front + 0.8), { tone: "lo", crease: "none" }));
  const tick = (v, w) => k.segment([68, front + 0.8, zOf(v)], [68 + w, front + 0.8, zOf(v)], P);
  let minor = "", major = "";
  for (let v = 0; v <= 10; v += 0.5) if (v % 1) minor += tick(v, 2); else if (v % 5) minor += tick(v, 2.9); else major += tick(v, 8);
  out.push(L(minor, { tone: "mid" }), L(major, { tone: "hi" }));
  // Guide rods and lead screw.
  for (const x of [49, 63]) out.push(can(x, front + 4, 1.1, z + 3, TOWER_TOP - z - 3, { crease: "none" }, 14));
  out.push(can(56, front + 4, 2.2, z + 3, TOWER_TOP - z - 3, { crease: "none" }, 18));
  let thread = "";
  for (let h = z + 5; h < TOWER_TOP - 1; h += 2.2) thread += k.sideArc(56, front + 4, 2.2, h, P, 10);
  out.push(L(thread, { tone: "lo" }));
  return out.join("");
}

function towerCap() {
  const front = TOWER.y + TOWER.d, z = TOWER_TOP;
  return slab(TOWER.x - 2, TOWER.y - 2, TOWER.w + 4, TOWER.d + 13, 2.5, z, 4, {}, 0.7) +
    screws([[TOWER.x + 1.5, TOWER.y + 2], [TOWER.x + TOWER.w - 1.5, TOWER.y + 2], [TOWER.x + 1.5, front + 7], [TOWER.x + TOWER.w - 1.5, front + 7]], z + 4, 1.4) +
    can(56, front - 2, 7, z + 4, 2) + can(56, front - 2, 5, z + 6, 4) + L(k.knurl(56, front - 2, 5, z + 6, z + 10, 34, P), { tone: "lo" }) +
    L(k.ring(56, front - 2, 2.2, z + 10, P, 20), { tone: "lo" }) + D([at(56, front - 2, z + 10)], { size: 0.7 });
}

function carriage() {  // built at 0 V
  const z = PIVOT[1], y = TOWER.y + TOWER.d + 1;
  return slab(46, y, 20, 9, 1.5, z - 7, 14, { tone: "hi", crease: "lo", inner: L(k.sideSeam({ x: 46, y, w: 20, d: 9, r: 1.5 }, z + 4, P, 4), { tone: "faint" }) }, 0.6) +
    can(49, y + 3, 2.4, z + 7, 2.4, {}, 18) + can(63, y + 3, 2.4, z + 7, 2.4, {}, 18) + can(56, y + 3, 3.8, z + 7, 3, {}, 22) +
    D([at(48.4, y + 9, z - 4.5), at(63.6, y + 9, z - 4.5)], { size: 0.6 }) +
    S(sidePrism([[65.5, z - 0.8], [69, z], [65.5, z + 0.8]], y + 6, y + 8), { tone: "hi", crease: "none" }) +
    L(faceRing(56, z, 3.4, y + 9), { tone: "mid" });
}

function dial() {
  const [x, y] = DIAL, out = [];
  out.push(can(x, y, DIAL_R + 1.6, BOX_H, 1.4, {}, 56), can(x, y, DIAL_R, BOX_H + 1.4, 5.6, { tone: "hi", crease: "lo" }, 60, 0.8));
  out.push(L(k.knurl(x, y, DIAL_R, BOX_H + 1.4, BOX_H + 4.6, 72, P, 0.3), { tone: "lo" }), L(k.sideArc(x, y, DIAL_R, BOX_H + 4.6, P, 40), { tone: "faint" }));
  out.push(L(k.ring(x, y, DIAL_R - 1.8, DIAL_TOP, P, 60), { tone: "lo" }));
  const ticks = k.radialTicks(x, y, DIAL_R - 1.8, 20, 10, DIAL_TOP, [1.8, 3], P, DIAL_ZERO - SWING, SWING * 2);
  out.push(L(ticks.minor, { tone: "mid" }), L(ticks.major, { tone: "hi" }));
  return out.join("");
}
const DIAL_ZERO = -Math.PI / 6, SWING = 2.1;     // radians either side of zero for +/- 5 V

export function needle(error) {
  const [x, y] = DIAL, a = DIAL_ZERO + (Math.max(-5, Math.min(5, error)) / 5) * SWING, s = Math.sin(a), c = -Math.cos(a);
  return `<path class="iso-line needle" data-tone="lit" data-free="start" d="${k.lineOnTop([x - s * 4, y - c * 4], [x + s * (DIAL_R - 4.4), y + c * (DIAL_R - 4.4)], DIAL_TOP + 0.2, P)}"/>` +
    can(x, y, 1.7, DIAL_TOP, 1, {}, 16);
}
export const lamp = (on) => can(LAMP[0], LAMP[1], 4.6, BOX_H, 1.6) + can(LAMP[0], LAMP[1], 3.2, BOX_H + 1.6, 4.4, { tone: on ? "red" : "mid", className: on ? "lamp-on" : "" }, 24, 0.6);

// The beam. `drop` is the height in volts of the point above the drive pin.
export function beam(drop) {
  const rise = drop * UNIT, angle = Math.atan2(rise, ARM), [x0, z0] = PIVOT;
  const c = Math.cos(angle), s = Math.sin(angle), len = (OUT_X + 11 - x0) / c;
  const place = (along, up) => [x0 + along * c - up * s, z0 + along * s + up * c];
  const ring = [];
  for (let i = 0; i <= 14; i++) { const t = Math.PI / 2 + (Math.PI * i) / 14; ring.push(place(6 * Math.cos(t), 6 * Math.sin(t))); }
  for (let i = 0; i <= 14; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 14; ring.push(place(len - 5 + 5 * Math.cos(t), 5 * Math.sin(t))); }
  const slot = (from, to, r, y) => {
    const pts = [];
    for (let i = 0; i <= 8; i++) { const t = Math.PI / 2 + (Math.PI * i) / 8; pts.push(place(from + r * Math.cos(t), r * Math.sin(t))); }
    for (let i = 0; i <= 8; i++) { const t = -Math.PI / 2 + (Math.PI * i) / 8; pts.push(place(to + r * Math.cos(t), r * Math.sin(t))); }
    return k.pathOf(pts.map(([x, z]) => at(x, y, z)), true);
  };
  const d1 = (tapX(GAIN_MAX) - x0 - 5) / c, d2 = (tapX(GAIN_MIN) - x0 + 5) / c, o = ARM / c;
  return S(sidePrism(ring, -4, 4), { tone: "hi", crease: "lo" }) +
    `<path class="slot" d="${slot(d1, d2, 1.6, 4)}${slot(o - 5, o + 5, 2, 4)}"/>` +
    L(slot(d1, d2, 1.6, 4) + slot(o - 5, o + 5, 2, 4) + slot(d2 + 12, o - 14, 2.4, 4), { tone: "mid" }) +
    D([d2 + 6, o - 9.5].map((along) => { const [x, z] = place(along, 0); return at(x, 4, z); }), { size: 0.7 });
}

// Drive pin: joins the carriage to the beam. `grip` 1 engaged, 0 pulled back clear of the beam.
export const drivePin = (volts, grip) => pin(OUT_X, zOf(volts), 1.7, -12, -11.5 + 7 * grip);
export const driveTip = (volts, grip) => (grip > 0.95 ? pin(OUT_X, zOf(volts), 1.7, 4, 7.5) + pin(OUT_X, zOf(volts), 2.6, 7.5, 9) + D([at(OUT_X, 9, zOf(volts))], { size: 0.7 }) : "");

// Tap shoe: rides the beam and carries the V- blade.
export function shoe(gain, volts) {
  const x = tapX(gain), z = zOf(volts);
  const plateIn = [[x - 5, z - 4], [x + 5, z - 4], [x + 5, z + 4], [x - 5, z + 4]];
  return S(sidePrism(plateIn, 4, 6.5), { tone: "hi", crease: "lo" }) +
    D([at(x - 3.6, 6.5, z + 2.6), at(x + 3.6, 6.5, z + 2.6), at(x - 3.6, 6.5, z - 2.6), at(x + 3.6, 6.5, z - 2.6)], { size: 0.5 }) +
    slab(x - 1.6, 6.5, 3.2, 8, 0.4, z - 1, 2, { tone: "hi", crease: "lo" });
}

export function station(gain) {
  const x = tapX(gain), out = [];
  out.push(`<path class="iso-halo soft" d="${k.haloOf({ x: x - 12, y: 15, w: 24, d: 26, r: 2 }, 3, 0.1, P)}"/>`);
  out.push(slab(x - 13, 13, 26, 30, 2.5, 3, 5, {}, 0.6));
  out.push(screws([[x - 10, 16], [x + 10, 16], [x - 10, 40], [x + 10, 40]], STATION_H, 1.4));
  // Pointer down to the gain ruler.
  out.push(slab(x - 1, 43, 2, 5.6, 0.4, 3, 1.6, { tone: "hi", crease: "none" }));
  out.push(can(x, POST_Y, 5, STATION_H, 3), can(x, POST_Y, 2.4, STATION_H + 3, POST_TOP - STATION_H - 3, { crease: "none" }));
  return out.join("");
}
export function input(gain, volts) {
  const x = tapX(gain), z = zOf(volts), out = [];
  out.push(slab(x - 1.6, 15, 3.2, 14, 0.4, z - 1, 2, { lit: true, className: "source" }));
  out.push(slab(x - 5.5, POST_Y - 6, 11, 12, 1.6, z - 5, 10, { lit: true, className: "source" }, 0.6));
  out.push(L(k.sideSeam({ x: x - 5.5, y: POST_Y - 6, w: 11, d: 12, r: 1.6 }, z - 2, P, 4), { tone: "lo" }));
  out.push(pin(x, z + 1, 1.2, POST_Y + 6, POST_Y + 8), pin(x, z + 1, 3, POST_Y + 8, POST_Y + 11, { tone: "hi" }));
  out.push(L(faceRing(x, z + 1, 1.7, POST_Y + 11), { tone: "lo" }));
  if (POST_TOP - z - 5 > 0.2) out.push(can(x, POST_Y, 2.4, z + 5, POST_TOP - z - 5, { crease: "none" }));
  let marks = "";
  for (let v = Math.ceil((volts * UNIT + 5.5) / UNIT); v <= 6; v++) marks += k.sideArc(x, POST_Y, 2.4, zOf(v), P, 12);
  out.push(L(marks, { tone: "lo" }), can(x, POST_Y, 3.4, POST_TOP, 2.4));
  return out.join("");
}

const part = (name, body = "") => `<g data-part="${name}">${body}</g>`;
export function machine() {
  return k.figureSvg({
    width: WIDTH, height: HEIGHT,
    label: "A servo beam on a base plate. The beam is hinged at the left. A blue pointer on a post sets the input height, and a blade on the beam sits beside it. A box marked with the op-amp symbol watches the gap between the two and drives a carriage up a tower, lifting the far end of the beam until the blade is level with the pointer.",
    body: [
      part("plate", plate()), part("rails", rails()), part("ground", hinge(true)), part("rest", rest()), part("amp", box()),
      part("tower", tower()), part("carriage", carriage()), part("cap", towerCap()), part("pin"), part("beam"), part("tip"),
      part("ground", hinge(false)), part("tap"), part("station"), part("input"), part("lamp"), part("amp", dial()), part("needle"),
    ],
  });
}
export const lift = (volts) => k.translateAlong(P, [0, 0, volts * UNIT]);
export const screenUnits = { volt: UNIT * Math.cos(Math.PI / 6) * P.scale, x: k.axisVector(P, [1, 0, 0]) };
