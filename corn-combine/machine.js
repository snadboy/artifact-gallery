// The cutaway combine, drawn with the Anatomy kit. Near-side covers, wheel and tank wall are left off.
import * as k from "./iso-kit.js";
import * as G from "./lathe.js";
import { earSvg } from "./ear.js";
import * as M from "./model.js";

export const WIDTH = 1240, HEIGHT = 640;
const { DECK, ROTOR, SHOE, ELEV, TANK, ROW } = M, TAU = Math.PI * 2;
const SOIL = { x: -262, y: -66, w: 496, d: 132, r: 6 };
export const P = k.fitProjection([...k.boxCorners(SOIL, -14, 0), [-200, 38, 122], [70, -34, 182], [0, 0, 178]], WIDTH, HEIGHT, { pad: 18, azimuth: 105, elevation: 27 });
const V = G.viewOf(P), LT = G.lightOf(P);
const S = k.solidSvg, L = k.lineSvg, D = k.dotsSvg;
const at = (x, y, z) => k.iso([x, y, z], P);
const line = (...pts) => k.pathOf(pts.map((p) => k.iso(p, P)));
const loop = (...pts) => k.pathOf(pts.map((p) => k.iso(p, P)), true);
const slab = (x, y, w, d, r, z, h, style = {}, bevel = 0) => S(k.slabOf({ x, y, w, d, r }, z, h, P, 4, bevel), { tone: "mid", ...style });
const along = { x: (y, z) => G.frameOf([0, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]), y: (x, z) => G.frameOf([x, 0, z], [0, 1, 0], [0, 0, 1], [1, 0, 0]) };
const drum = (F, s0, s1, r, style = {}) => S(G.disc(s0, s1, r, F, P), { tone: "mid", ...style });
const XZ = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
const profile = (pts, y0, y1, style = {}) => S(G.prismOf(XZ, pts, y0, y1, P), { tone: "mid", ...style });
const bolts = (pts, size = 0.9) => D(pts.map((p) => at(...p)), { size });
const dotPath = (pts) => pts.map(([x, y]) => `M${x.toFixed(1)} ${y.toFixed(1)}h0`).join("");

// Any convex solid from its faces.
function poly(faces, style = {}) {
  const all = faces.flat(), c = all.reduce((s, p) => G.add3(s, p), [0, 0, 0]).map((v) => v / all.length), tones = ["", "", "", "", ""]; let crease = "";
  for (const f of faces) {
    let n = G.unit3(G.cross3(G.sub3(f[1], f[0]), G.sub3(f[f.length - 1], f[0])));
    const m = f.reduce((s, p) => G.add3(s, p), [0, 0, 0]).map((v) => v / f.length);
    if (G.dot3(n, G.sub3(m, c)) < 0) n = G.mul3(n, -1);
    if (G.dot3(n, V) <= 1e-6) continue;
    const d = loop(...f); tones[G.bandOf(G.dot3(n, LT))] += d; crease += d;
  }
  const hull = k.pathOf(G.hullOf(all.map((p) => k.iso(p, P))), true);
  return S({ fill: hull, outline: hull, crease, top: tones[4], shades: tones.slice(0, 4) }, { tone: "mid", ...style });
}
// Sections of matching points joined by faces.
function loft(sections, style) {
  const f = [sections[0], sections[sections.length - 1]];
  for (let i = 1; i < sections.length; i++) for (let j = 0; j < sections[i].length; j++) { const n = (j + 1) % sections[i].length; f.push([sections[i - 1][j], sections[i - 1][n], sections[i][n], sections[i][j]]); }
  return poly(f, style);
}

const wheel = (x, y, r, w) => {
  const F = { ...along.y(x, r), o: [x, y, r] };
  return S(G.solidOf([[0, r - 5], [2, r - 1], [5, r], [w - 5, r], [w - 2, r - 1], [w, r - 5]], F, P), { tone: "mid" }) + L(G.circleOf(F, w, r * 0.55, P), { tone: "mid" }) + L(G.circleOf(F, w, r * 0.2, P), { tone: "mid" });
};

function soil() {
  const x1 = SOIL.x + SOIL.w; let furrows = "";
  for (let y = -57; y <= 57; y += 9.5) furrows += line([SOIL.x, y, 0], [x1, y, 0]);
  const rough = Array.from({ length: 420 }, (_, i) => at(SOIL.x + 4 + M.hash(i) * (SOIL.w - 8), SOIL.y + 4 + M.hash(i + 500) * (SOIL.d - 8), 0));
  return `<path class="iso-halo" d="${k.haloOf(SOIL, -14, 10, P)}"/>` + slab(SOIL.x, SOIL.y, SOIL.w, SOIL.d, SOIL.r, -14, 14, { className: "soil", inner: L(k.sideSeam(SOIL, -4, P, 4), { tone: "faint" }) + L(furrows, { tone: "faint" }) }, 1.2) + D(rough, { size: 0.8, tone: "lo" });
}

const WALL = [[-6, 104], [34, 127], [182, 127], [204, 108], [204, 66], [178, 32], [36, 28], [30, 58], [-6, 84]];
function shell() {
  const face = loop(...WALL.map(([x, z]) => [x, -34, z])), out = [];
  out.push(`<path class="wall" d="${face}"/>`);
  let ribs = ""; for (const x of [40, 66, 92, 118, 144, 170]) ribs += line([x, -34, x > 174 ? 32 : 29 + (x - 36) * 0.028], [x, -34, 127]);
  out.push(L(ribs, { tone: "faint" }), L(face, { tone: "mid" }));
  out.push(bolts(WALL.flatMap(([x, z], i) => { const [a, b] = WALL[(i + 1) % WALL.length]; return [0.2, 0.5, 0.8].map((f) => [M.mix(x, a, f), -34, M.mix(z, b, f) + (z > 90 ? -2 : 2)]); })));
  // Chassis rail, axles.
  out.push(slab(18, -34, 182, 5, 1, 30, 7, {}, 0.6));
  return out.join("");
}

const sieve = (z, gap) => {
  const w = SHOE.x1 - SHOE.x0, out = [slab(SHOE.x0, -22, w, 44, 1, z - 2.4, 2.4, { inner: "" })]; let slats = "", teeth = "";
  for (let x = SHOE.x0 + gap; x < SHOE.x1; x += gap) { slats += line([x, -22, z], [x, 22, z]); if (gap > 5) for (let y = -20; y < 22; y += 4) teeth += line([x, y, z], [x + 2.4, y, z + 1.3]); }
  return out[0] + L(slats, { tone: "mid" }) + (teeth ? L(teeth, { tone: "lo", free: true }) : "");
};
function shoe() {
  const F = along.y(50, 45), out = [];
  out.push(profile([[34, 25], [SHOE.x1 - 4, SHOE.pan + 1], [SHOE.x1 - 4, SHOE.pan + 2.4], [34, 26.6]], -22, 22));
  out.push(drum(along.y(ELEV.x - 2, 29), -22, 30, 1), L(augerLine(along.y(ELEV.x - 2, 29), -21, 29, 1, 3, 7, 0), { tone: "mid" }));
  return { low: out.join(""), fan: drum(F, -20, 18, 12, { crease: "lo" }) + L(G.circleOf(F, 18, 9.6, P), { tone: "mid" }), F };
}
// Flighting on a shaft: the visible front of a helix, with its edge joined back to the core.
function augerLine(F, s0, s1, r0, r1, pitch, phase, hand = 1) {
  let edge = "", webs = "", pen = false;
  const n = Math.round(((s1 - s0) / pitch) * 26);
  for (let i = 0; i <= n; i++) {
    const s = M.mix(s0, s1, i / n), a = hand * ((s - s0) / pitch) * TAU + phase, seen = G.dot3(G.radialOf(F, a), V) > -0.12;
    if (!seen) { pen = false; continue; }
    const [x, y] = k.iso(G.pointOf(F, s, r1, a), P); edge += `${pen ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; 
    if (i % 3 === 0 || !pen) { const [u, v] = k.iso(G.pointOf(F, s, r0, a), P); webs += `M${x.toFixed(1)} ${y.toFixed(1)}L${u.toFixed(1)} ${v.toFixed(1)}`; }
    pen = true;
  }
  return edge + webs;
}

const RF = along.x(0, ROTOR.z);
const arcX = (x, r, a0, a1, n = 16) => k.pathOf(Array.from({ length: n + 1 }, (_, i) => k.iso(G.pointOf(RF, x, r, M.mix(a0, a1, i / n)), P)));
const rad = (d) => (d * Math.PI) / 180;
function cage() {
  // Far half of the rotor housing, and the grate under it: heavy concave first, open separator after.
  let ribs = "", bars = "", front = "", wires = "";
  for (let x = 44; x <= 168; x += 12.4) ribs += arcX(x, ROTOR.cage + 1.4, rad(60), rad(215));
  for (let a = 65; a <= 215; a += 25) ribs += line(G.pointOf(RF, 44, ROTOR.cage + 1.4, rad(a)), G.pointOf(RF, 168, ROTOR.cage + 1.4, rad(a)));
  const grate = (x0, x1, dx, da) => {
    let b = ""; for (let x = x0; x <= x1 + 0.1; x += dx) b += arcX(x, ROTOR.cage + 1, rad(-150), rad(-22), 14);
    let w = ""; for (let a = -150; a <= -22; a += da) w += line(G.pointOf(RF, x0, ROTOR.cage + 1, rad(a)), G.pointOf(RF, x1, ROTOR.cage + 1, rad(a)));
    return [b, w];
  };
  [bars, front] = grate(60, 110, 5, 8); const sep = grate(114, 166, 6.5, 21.3);
  return { back: L(ribs, { tone: "lo" }), front: `<g class="grate">${L(bars + front, { tone: "hi" })}${L(sep.join(""), { tone: "mid" })}</g>` };
}
const rotorBody = () => drum(RF, ROTOR.x0 - 6, ROTOR.x1 + 5, 3, {}) + S(G.solidOf([[ROTOR.x0 - 2, 6], [ROTOR.x0 + 12, ROTOR.r - 3.4], [ROTOR.x1, ROTOR.r - 3.4]], RF, P), { tone: "mid" });
function rotorBars(phase) {
  let faces = "", tops = "";
  const bar = (x0, x1, a, w, h) => {
    const r0 = ROTOR.r - 3.4, r1 = r0 + h, f = G.dot3(G.radialOf(RF, a), V); if (f < -0.05) return;
    const q = (r, da) => [G.pointOf(RF, x0, r, a + da), G.pointOf(RF, x1, r, a + da)];
    const [a0, a1] = q(r1, -w), [b0, b1] = q(r1, w), [c0, c1] = q(r0, w), [d0, d1] = q(r0, -w);
    faces += k.pathOf(G.hullOf([a0, a1, b0, b1, c0, c1, d0, d1].map((p) => k.iso(p, P))), true); tops += loop(a0, a1, b1, b0);
  };
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) bar(56 + i * 6.4, 61 + i * 6.4, phase + (row / 3) * TAU + i * 0.42, 0.17, 3);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++) bar(117 + i * 7, 119 + i * 7, phase + (row / 3) * TAU + i * 0.5 + 3.8, 0.08, 3.4);
  return `<path class="bars" d="${faces}"/><path class="bartops" d="${tops}"/>` + L(augerLine(RF, ROTOR.x0, ROTOR.x0 + 13, 9, ROTOR.r - 1, 22, phase, -1), { tone: "hi" });
}

function tank() {
  const { x0, x1, y0, y1, z0, z1 } = TANK, back = [];
  const inner = (pts) => `<path class="wall" d="${loop(...pts)}"/>` + L(loop(...pts), { tone: "mid" });
  back.push(inner([[x0, y0, z0], [x1, y0, z0], [x1 + 8, y0, z1], [x0 - 8, y0, z1]]), inner([[x1, y0, z0], [x1, y1, z0], [x1 + 8, y1, z1], [x1 + 8, y0, z1]]));
  // A heap with a peak under the spout.
  const base = (z, g) => { const f = (z - z0) / (z1 - z0); return [[x0 - 8 * f + g, y0 + g], [x1 + 8 * f - g, y0 + g], [x1 + 8 * f - g, y1 - g], [x0 - 8 * f + g, y1 - g]].map(([x, y]) => [x, y, z]); };
  const ringAt = (r, z) => Array.from({ length: 4 }, (_, i) => { const b = base(146, 1)[i]; return [M.mix(b[0], M.HEAP.x, r), M.mix(b[1], M.HEAP.y, r), z]; });
  back.push(loft([base(z0 + 0.1, 0.5), base(146, 1), ringAt(0.55, 152), ringAt(0.94, 156)], { className: "heap", crease: "none" }));
  const specks = Array.from({ length: 330 }, (_, i) => { const r = Math.sqrt(M.hash(i + 40)), s = M.hash(i + 90) * 4, e = Math.floor(s), a = base(146, 2)[e], b = base(146, 2)[(e + 1) % 4], f = s - e; return at(M.mix(M.HEAP.x, M.mix(a[0], b[0], f), r), M.mix(M.HEAP.y, M.mix(a[1], b[1], f), r), 156 - 9.5 * r); });
  for (let i = 0; i < 300; i++) specks.push(at(M.mix(x0, x1, M.hash(i + 300)), y1 - 0.5, M.mix(z0 + 1, 145, M.hash(i + 700))));
  back.push(`<path class="specks" d="${dotPath(specks)}"/>`);
  const front = L(line([x0 - 8, y0, z1], [x0 - 8, y1, z1], [x1 + 8, y1, z1]) + line([x0, y1, z0], [x0 - 8, y1, z1]) + line([x1, y1, z0], [x1 + 8, y1, z1]) + line([x0, y1, z0], [x1, y1, z0]), { tone: "mid" });
  const engine = slab(150, -32, 44, 54, 3, 128, 26, { inner: L(Array.from({ length: 6 }, (_, i) => loop([158, 22, 133 + i * 3], [186, 22, 133 + i * 3], [186, 22, 134.4 + i * 3], [158, 22, 134.4 + i * 3])).join(""), { tone: "lo" }) }, 1) + slab(160, -22, 24, 26, 2, 154, 3) + S(k.cylinder(188, -22, 3, 154, 18, P, 20), { tone: "mid" });
  return { back: engine + back.join(""), front };
}
function elevator() {
  const { x, y, z0, z1 } = ELEV, out = [];
  out.push(L(line([x - 5, y + 4, z0], [x - 5, y + 4, z1]) + line([x + 5, y + 4, z0], [x + 5, y + 4, z1]) + line([x - 5, y - 4, z0], [x - 5, y - 4, z1]) + line([x + 5, y - 4, z0], [x + 5, y - 4, z1]), { tone: "hi" }));
  return { rails: out.join(""), boot: slab(x - 7, y - 6, 14, 12, 2, z0 - 7, 7, {}, 0.6), head: slab(x - 7, y - 24, 14, 30, 2, z1, 7, {}, 0.8) + bolts([[x - 4, y + 3, z1 + 7], [x + 4, y + 3, z1 + 7]]) };
}
function paddles(shift) {
  const { x, y, z0, z1 } = ELEV, gap = 9; let out = "";
  for (let z = z0 + (shift % gap); z < z1 - 3; z += gap) {
    const lump = Array.from({ length: 11 }, (_, i) => at(x - 4 + 8 * M.hash(i * 3 + 1), y - 3 + 6 * M.hash(i * 5 + 2), z + 1.4 + 1.6 * M.hash(i + 7)));
    out += slab(x - 4.6, y - 3.6, 9.2, 7.2, 0.5, z, 0.8) + `<path class="kernels bulk" d="${dotPath(lump)}"/>`;
  }
  return out;
}

// Feeder house: a sloped floor, a far wall, and a slatted chain that drags the ears up it.
const FE = { a: [-60, 30], b: [36, 79] }, slope = (() => { const d = [FE.b[0] - FE.a[0], FE.b[1] - FE.a[1]], n = Math.hypot(...d); return { u: [d[0] / n, d[1] / n], n }; })();
const onFeeder = (s, h, y) => [FE.a[0] + slope.u[0] * s - slope.u[1] * h, y, FE.a[1] + slope.u[1] * s + slope.u[0] * h];
function feeder() {
  const q = (s, h) => { const p = onFeeder(s, h, 0); return [p[0], p[2]]; };
  const wall = [[0, 0], [slope.n, 0], [slope.n, 26], [0, 22]].map(([s, h]) => onFeeder(s, h, -19));
  const back = `<path class="wall" d="${loop(...wall)}"/>` + L(loop(...wall), { tone: "mid" }) + profile([q(0, -2), q(slope.n, -2), q(slope.n, 0), q(0, 0)], -19, 19, {});
  const rollers = [6, slope.n - 7].map((s, i) => { const p = onFeeder(s, i ? 12 : 10, 0); return drum(along.y(p[0], p[2]), -17, 17, i ? 5.5 : 6.5, { crease: "lo" }); }).join("");
  return { back, rollers, top: profile([q(-2, 22), q(slope.n - 6, 26), q(slope.n - 6, 28), q(-2, 24)], -19, 19, {}) };
}
function slats(shift) {
  let d = "", up = ""; const n = slope.n;
  for (let s = 6 + (shift % 10); s < n - 6; s += 10) d += loop(onFeeder(s, 4.2, -15), onFeeder(s + 1.6, 4.2, -15), onFeeder(s + 1.6, 4.2, 15), onFeeder(s, 4.2, 15));
  for (let s = n - 6 - (shift % 10); s > 6; s -= 10) up += loop(onFeeder(s, 17.4, -15), onFeeder(s + 1.6, 17.4, -15), onFeeder(s + 1.6, 17.4, 15), onFeeder(s, 17.4, 15));
  const chain = (h) => [-13, 13].map((y) => line(onFeeder(5, h, y), onFeeder(n - 6, h, y))).join("");
  return { low: L(chain(4.2), { tone: "mid" }) + `<path class="slat" d="${d}"/>`, high: L(chain(17.4), { tone: "mid" }) + `<path class="slat" d="${up}"/>` };
}

function cab() {
  const pr = (pts, y0, y1, st) => profile(pts, y0, y1, st), out = [];
  out.push(slab(-26, -30, 66, 60, 3, 116, 5, {}, 0.8));
  const g = [[-22, 121], [34, 121], [34, 164], [-10, 164]];
  out.push(pr(g, -27, 27, { className: "glass", tone: "hi", inner: L(line([10, 27, 121], [12, 27, 164]) + line([-22, 0, 121], [-10, 0, 164]), { tone: "lo" }) }));
  // Seat and wheel seen through the glass.
  out.push(L(loop([12, 8, 126], [24, 8, 126], [26, 8, 146], [22, 8, 146], [20, 8, 131], [12, 8, 131]) + line([-6, 8, 121], [-2, 8, 137]) + loop([-7, 8, 135], [3, 8, 140], [3.6, 8, 139], [-6.4, 8, 134]), { tone: "lo" }));
  out.push(slab(-16, -29, 54, 58, 4, 164, 6, { tone: "hi" }, 1), bolts([[-12, 26, 167], [-12, -26, 167], [-12, 14, 167], [-12, -14, 167]], 1.3));
  return out.join("");
}

function trough() {
  const pts = Array.from({ length: 13 }, (_, i) => { const a = rad(180 + i * 15); return [-76 + 15 * Math.cos(a), 41 + 14 * Math.sin(a)]; });
  let fill = ""; for (let i = 1; i < pts.length; i++) fill += loop([pts[i - 1][0], -57, pts[i - 1][1]], [pts[i][0], -57, pts[i][1]], [pts[i][0], 57, pts[i][1]], [pts[i - 1][0], 57, pts[i - 1][1]]);
  const back = `<path class="wall seam" d="${loop([-61, -57, 41], [-61, 57, 41], [-61, 57, 66], [-61, -57, 66])}"/>` + L(loop([-61, -57, 41], [-61, 57, 41], [-61, 57, 66], [-61, -57, 66]), { tone: "mid" }) + `<path class="wall seam" d="${fill}"/>`;
  const rim = L(k.pathOf(pts.map(([x, z]) => at(x, 57, z))) + line([pts[0][0], -57, 41], [pts[0][0], 57, 41]) + line([pts[4][0], -57, pts[4][1]], [pts[4][0], 57, pts[4][1]]), { tone: "mid" });
  return { back: back + slab(-63, -58, 5, 116, 1, 66, 5, {}, 0.6), rim };
}
const AF = along.y(-76, 42);
function auger(phase) {
  return drum(AF, -57, 55, 5, { crease: "lo" }) + `<path class="flight" d="${augerLine(AF, 10, 55, 5, 11.5, 16, -phase, -1)}"/><path class="flight" d="${augerLine(AF, -56, -10, 5, 11.5, 16, phase, 1)}"/>`;
}

// A snout: slim and low at the front, a rounded hood at the back.
function snout(y) {
  const sec = (x, z, w, h) => Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return [x, y + w * Math.cos(a), z + h * Math.sin(a)]; });
  return loft([sec(-214, 3, 0.8, 1), sec(-190, 6, 4.4, 6), sec(-160, 13, 8.6, 11), sec(-128, 23, 10.4, 14), sec(-93, 35, 10.6, 14)], { crease: "faint" }) + bolts([[-150, y + 7, 22], [-120, y + 8, 33], [-104, y + 8, 39]]);
}
const deckPt = (x, y, h = 0) => [x, y, M.deckZ(x) + h];
const ROLL_Y = 3.1, rollF = (y) => G.frameAlong([DECK.x0 - 4, y, DECK.z0 - 6.5], [DECK.x1 - DECK.x0 + 4, 0, DECK.z1 - DECK.z0]);
const ROLL_LEN = Math.hypot(DECK.x1 - DECK.x0 + 4, DECK.z1 - DECK.z0) - 2;
function rowUnit(y, live) {
  const plate = (a, b) => poly([[deckPt(-152, a), deckPt(-95, a), deckPt(-95, b), deckPt(-152, b)], [deckPt(-152, a, -1), deckPt(-95, a, -1), deckPt(-95, b, -1), deckPt(-152, b, -1)], [deckPt(-152, b), deckPt(-95, b), deckPt(-95, b, -1), deckPt(-152, b, -1)], [deckPt(-152, a), deckPt(-152, b), deckPt(-152, b, -1), deckPt(-152, a, -1)]], { tone: live ? "hi" : "mid" });
  const roll = (s) => S(G.solidOf([[-7, 0.5], [2, 2.2], [ROLL_LEN, 2.2]], rollF(y + s * ROLL_Y), P), { tone: "mid" });
  return { rollFar: roll(-1), rollNear: roll(1), plates: plate(y - 9, y - 0.8) + plate(y + 0.8, y + 9) + bolts([-1, 1].flatMap((s) => [-140, -122, -104].map((x) => deckPt(x, y + s * 7.6)))) };
}
function flutes(y, s, phase) { return L(G.ribsOf(rollF(y + s * ROLL_Y), 2, ROLL_LEN, 2.9, 8, P, { phase: s * phase, least: 0 }), { tone: "hi", className: "flute" }); }
function chains(y, shift, live) {
  let lugs = "", track = "";
  for (const s of [-1, 1]) {
    track += line(deckPt(-150, y + s * 3.6, 1), deckPt(-97, y + s * 3.6, 1)) + line(deckPt(-150, y + s * 6.4, 1), deckPt(-97, y + s * 6.4, 1));
    for (let x = -150 + ((shift + (s > 0 ? 6 : 0)) % 12); x < -97; x += 12) lugs += loop(deckPt(x, y + s * 4, 1), deckPt(x, y + s * 1.2, 1), deckPt(x, y + s * 1.2, 3), deckPt(x, y + s * 4, 3));
  }
  return L(track, { tone: "mid" }) + `<path class="lug" d="${lugs}"/>`;
}

// A dry plant with its leaves; the part already drawn below the plates is simply gone from view.
function plantUp(x, y, down, seed, simple) {
  const top = M.TALL - down + 4 * (M.hash(seed) - 0.5), z0 = x > DECK.x0 ? M.deckZ(x) : 0; if (top < z0 + 1) return "";
  const lean = 1.5 * (M.hash(seed + 5) - 0.5); let leaves = "";
  for (let i = 0; i < 8; i++) {
    const z = 16 + i * 13 - down; if (z < z0 + 1) continue;
    const a = (i % 2 ? 0 : Math.PI) + 0.9 + M.hash(seed + i) * 1.1, len = (15 - i * 0.7) * Math.min(1, 0.3 + (z - z0) / 22), c = Math.cos(a) * len, s = Math.sin(a) * len, up = [], lo = [];
    for (let j = 0; j <= 4; j++) { const f = j / 4, h = z + 10 * f - 17 * f * f, w = 1.5 * Math.sin(Math.PI * Math.min(1, 0.2 + f * 0.8)); up.push(at(x + c * f, y + s * f, h + w)); lo.push(at(x + c * f, y + s * f, h - w)); }
    leaves += k.pathOf([...up, ...lo.reverse()], true);
  }
  const stem = line([x, y, z0], [x + lean, y, top]), tassel = down > 100 ? "" : [-1, 0, 1].map((s) => line([x + lean, y, top], [x + lean + s * 3.4, y + s, top + 9 - Math.abs(s) * 2])).join("");
  return simple ? `<path class="ghost" d="${leaves}"/><path class="ghost stem" d="${stem}"/>` : `<path class="leaf" d="${leaves}"/><path class="stalk-edge" d="${stem}"/><path class="stalk" d="${stem}"/><path class="tassel" d="${tassel}"/>`;
}
// Below the rolls the stalk is folded and crushed against the ground.
function plantDown(x, y, seed) {
  const nip = M.deckZ(x) - 9, pts = [];
  for (let i = 0; i <= 7; i++) { const f = i / 7; pts.push([x + (i % 2 ? 1 : -1) * 3.4 * f + 3 * f, y + 2.4 * f * (M.hash(seed + i) - 0.5), Math.max(0.4, nip * (1 - f))]); }
  return `<path class="crushed" d="${line([x, y, M.deckZ(x) - 1], ...pts)}"/>`;
}

export const COUNT = [-54, 14];              // neighbours drawn, in planting order around the followed plant
export function mount(stage) {
  const sh = shoe(), cg = cage(), tk = tank(), el = elevator(), fd = feeder(), tr = trough(), units = [-38, 0, 38].map((y) => rowUnit(y, y === ROW));
  const dyn = (n) => `<g data-d="${n}"></g>`;
  const rowArt = (i, y) => (i < 3 ? snout(y - 19) : "") + units[i].rollFar + dyn(`flA${i}`) + dyn(`down${i}`) + units[i].rollNear + dyn(`flB${i}`) + units[i].plates + dyn(`chain${i}`) + dyn(`up${i}`);
  const axle = drum(along.y(24, 44), -34, 33, 5, {}) + drum(along.y(24, 44), 33, 36, 9, {}) + L(G.circleOf(along.y(24, 44), 36, 6.4, P), { tone: "lo" }) + D(G.dotsOf(along.y(24, 44), 36, 7.6, 10, P, { all: true }), { size: 1 });
  const body = [
    wheel(24, -62, 44, 22), wheel(184, -58, 27, 15), soilTop(), dyn("stubble"), shell(), drum(along.y(184, 27), -40, 26, 3.4), drum(along.y(184, 27), 26, 29, 7),
    sh.low, `<g data-d="sieve2">${sieve(SHOE.sieve, 4)}</g>`, `<g data-d="sieve1">${sieve(SHOE.chaffer, 7)}</g>`, sh.fan, dyn("fan"),
    cg.back, dyn("cropBack"), rotorBody(), dyn("bars"), dyn("cropFront"), cg.front, tk.back, dyn("heapKernels"), tk.front, dyn("loose"), axle,
    fd.back, dyn("slatLow"), dyn("inFeeder"), fd.rollers, dyn("slatHigh"), fd.top, cab(),
    `<g class="elevator">`, el.boot, dyn("paddles"), dyn("lift"), el.rails, el.head, `</g>`,
    tr.back, dyn("auger"), dyn("inAuger"), tr.rim, ...[-38, 0, 38].map((y, i) => rowArt(i, y)),
  ].join("");
  function soilTop() { return ""; }
  stage.innerHTML = `<svg class="iso-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Cutaway drawing of a combine harvesting corn. The steps below describe what each part is doing."><g>${soil()}${body}</g></svg>`;
  const el$ = {}; stage.querySelectorAll("[data-d]").forEach((n) => (el$[n.dataset.d] = n));
  const set = (n, h) => { el$[n].innerHTML = h; };

  function draw(p, t) {
    const field = M.V * t, chain = 100 * t + 1200, rotor = -M.shaft((M.RPM / 60) * TAU, p, 3.2), rolls = M.shaft(100, p, 4), aug = M.shaft(25, p, 3.6), fine = true;
    set("bars", rotorBars(rotor)); set("auger", auger(aug));
    const sl = slats(125 * t + 1000); set("slatLow", sl.low); set("slatHigh", sl.high);
    set("paddles", paddles(52 * t + 900));
    const F = sh.F, spin = M.shaft(110, p, 4); set("fan", L(G.spokesOf(F, 18, 2.4, 9.4, 6, P, { phase: spin, sweep: 0.3 }), { tone: "hi" }) + L(G.circleOf(F, 18, 2.4, P), { tone: "hi" }));
    const shake = 1.4 * Math.sin(M.shaft(30, p, 7)), by = k.translateAlong(P, [shake, 0, shake * 0.3]), back = k.translateAlong(P, [-shake, 0, -shake * 0.3]);
    el$.sieve1.setAttribute("transform", by); el$.sieve2.setAttribute("transform", back);
    [-38, 0, 38].forEach((y, i) => { set(`flA${i}`, flutes(y, -1, rolls)); set(`flB${i}`, flutes(y, 1, rolls)); set(`chain${i}`, chains(y, chain, i === 2)); });

    // Plants. Neighbours are numbered from the followed one, 0.
    const bins = { cropBack: "", cropFront: "", inFeeder: "", inAuger: "" }, out = []; let stub = "", flat = "";
    [-38, 0, 38].forEach((y, r) => {
      let up = "", down = "", ears = ""; const live = r === 2, shift = live ? 0 : (r + 1) * 2.7;
      const lo = Math.floor((SOIL.x + 6 - DECK.x0 - shift - field) / M.SPACING) + 1, hi = Math.floor((SOIL.x + SOIL.w - 26 - DECK.x0 - shift - field) / M.SPACING);
      for (let i = lo; i <= hi; i++) {
        const x = DECK.x0 + field + shift + i * M.SPACING, tau = (x - DECK.x0) / M.V, seed = i * 13 + r * 101;
        if (x > DECK.x1) {
          const h = 5 + 3 * M.hash(seed); stub += line([x, y, 0], [x + 1, y, h]);
          const a = 0.5 * (M.hash(seed + 2) - 0.5); flat += line([x + 1, y, 0.5], [x + 12, y + 14 * a, 0.6], [x + 21, y + 18 * a + 3, 0.4]); continue;
        }
        const cut = tau > 0 ? M.pulled(tau) : 0, me = live && i === 0;
        const wrap = (s) => (s ? `<g class="plant${me ? " me" : ""}">${s}</g>` : "");
        if (x > DECK.x0 + 1) down += wrap(plantDown(x, y, seed));
        up += wrap(plantUp(x, y, cut, seed, !live));
        if (tau < M.SNAP) { const e = M.ear(tau, me ? 0 : seed); up += earSvg({ ...e, at: [e.at[0], e.at[1] - ROW + y, e.at[2]] }, P, { fine: me ? 1 : 0, cls: me ? "me" : live ? "other" : "far" }); }
        else if (tau < M.T.end) { const e = M.ear(tau, me ? 0 : seed); ears += earSvg({ ...e, at: [e.at[0], e.at[1] - ROW + y, e.at[2]] }, P, { fine: me ? 1 : 0, cls: me ? "me" : live ? "other" : "far" }); }
      }
      set(`up${r}`, up + ears); set(`down${r}`, down);
    });
    set("stubble", `<path class="flat" d="${flat}"/><path class="stub" d="${stub}"/>`);

    // Ears, husks and kernels past the header. The followed ear is drawn in full; its neighbours lightly.
    let some = "", mine = "", lifted = "", heap = "", bits = "", mybits = "", air = "";
    const n0 = Math.floor((M.T.end - t) / M.DT) + 1, n1 = Math.floor((5.4 - t) / M.DT);
    for (let i = n0; i <= Math.max(n1, 0); i++) {
      const tau = t + i * M.DT, me = i === 0, seed = me ? 0 : i * 13 + 202; if (tau < M.T.end) continue;
      if (tau < 5.4) {
        const e = M.ear(tau, seed), svg = e.at[0] > SOIL.x + SOIL.w - 6 ? "" : earSvg(e, P, { fine: me ? 1 : 0, cls: me ? "me" : "other" });
        if (e.where === "auger") bins.inAuger += svg;
        else if (e.where === "feeder") bins.inFeeder += svg;
        else if (e.where === "rotor") bins[G.dot3(G.radialOf(RF, e.angle), V) > -0.1 ? "cropFront" : "cropBack"] += svg;
        else air += svg;
        if (tau > M.T.rotor) for (let h = 0; h < 8; h++) {
          const b = M.husk(h, seed, tau); if (!b) continue;
          const c = Math.cos(b.turn), s = Math.sin(b.turn), [x, y, z] = b.at, w = me ? 4.4 : 3.4, d = loop([x - w * c, y - w * s, z - 1], [x, y + 1.4, z + 1.6], [x + w * c, y + w * s, z + 0.4], [x, y - 1.4, z - 1]);
          if (b.where === "rotor") { if (G.dot3(G.radialOf(RF, b.angle), V) > -0.1) bins.cropFront += `<path class="husk ${me ? "me" : "other"}" d="${d}"/>`; } else if (me) mybits += d; else bits += d;
        }
      }
      if (tau > M.rotorT(62)) for (let c = 0; c < (me ? 80 : 14); c++) {
        const q = M.kernel(c, seed, tau); if (!q || (!me && q[3] > 3)) continue;
        const [x, y] = k.iso(q, P), d = `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
        if (!me) some += d; else if (q[3] < 4) mine += d; else if (q[3] === 4) lifted += d; else heap += d;
      }
    }
    for (const n in bins) set(n, bins[n]);
    set("loose", `<path class="husk other" d="${bits}"/><path class="kernels other" d="${some}"/>${air}<path class="husk me" d="${mybits}"/><path class="kernels me" d="${mine}"/>`);
    set("lift", `<path class="kernels me" d="${lifted}"/>`); set("heapKernels", `<path class="kernels me" d="${heap}"/>`);
  }
  return { draw, svg: stage.querySelector("svg") };
}

// Views: what each step looks at, as world boxes.
const BOX = {
  all: [[SOIL.x, SOIL.y, -14, SOIL.x + SOIL.w, 66, 172]], field: [[-240, 0, 0, -90, 66, 120]], pull: [[-196, 24, 4, -96, 50, 78]], snap: [[-164, 26, 8, -98, 50, 56]],
  gather: [[-158, -8, 14, -56, 52, 62]], feeder: [[-94, -20, 24, 58, 24, 112]], husk: [[34, -22, 70, 104, 22, 124]], shell: [[54, -22, 50, 124, 22, 120]],
  clean: [[50, -22, 28, 178, 34, 112]], out: [[104, -24, 0, 218, 24, 122]], tank: [[20, -34, 20, 148, 40, 176]],
};
export function focus(id, ratio) {
  const pts = BOX[id].flatMap(([a, b, c, d, e, f]) => [a, d].flatMap((x) => [b, e].flatMap((y) => [c, f].map((z) => at(x, y, z))))), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  let x = Math.min(...xs), y = Math.min(...ys), w = Math.max(...xs) - x, h = Math.max(...ys) - y; const pad = id === "all" ? 0.02 : 0.07; x -= w * pad; y -= h * pad; w *= 1 + 2 * pad; h *= 1 + 2 * pad;
  if (w / h < ratio) { x -= (h * ratio - w) / 2; w = h * ratio; } else { y -= (w / ratio - h) / 2; h = w / ratio; }
  return [x, y, w, h];
}
export const project = (p) => k.iso(p, P);
// Names shown on the drawing: text, the point it names, and where the words sit, in pixels from it.
export const NAMES = {
  all: [["Corn head", [-128, 38, 38], 0, 96], ["Feeder house", [-20, 19, 60], 10, 90], ["Rotor", [70, 10, 114], 60, -150], ["Sieves", [150, 22, 58], 40, 80], ["Grain tank", [110, 3, 168], 40, -40]],
  field: [["Ear in its husk", [-1, 0, 0], 60, -40, "ear"], ["Snout", [-176, 19, 14], -10, 70], ["Ground speed: 4 mph", [-120, 60, 0], 0, 20]],
  pull: [["Gathering chain", [-112, 42, 31], 40, 50], ["Stalk rolls, turning inward", [-138, 41, 10], 0, 70], ["Deck plates", [-104, 33, 32], 20, -60]],
  snap: [["Ear", [0, 0, 0], 50, -60, "ear"], ["Stalk keeps going down", [-128, 39, 8], 0, 60], ["Deck plate", [-108, 46, 30], 30, 46]],
  gather: [["Cross auger", [-76, 20, 54], 30, -60], ["Gathering chain lugs", [-126, 42, 26], -10, 80]],
  feeder: [["Slatted chain", [-14, 15, 60], 10, 90], ["Rotor inlet", [44, 8, 108], 30, -50]],
  husk: [["Rasp bars on the rotor", [66, 8, 116], 20, -44], ["Husk tearing away", [0, 0, 0], -50, 90, "ear"]],
  shell: [["This ear", [0, 0, 0], 50, -70, "ear"], ["Concave: a curved grate", [100, 16, 86], 70, 40], ["Loose kernels", [76, 12, 68], -50, 40]],
  clean: [["Separator grate", [142, 14, 84], 40, -90], ["Upper sieve", [150, 22, 60], 50, 30], ["Lower sieve", [128, 22, 50], 40, 70], ["Fan", [50, 18, 52], -30, 60]],
  out: [["Bare cobs and husks", [180, 0, 74], 46, -50], ["Crushed stalks", [214, 40, 1], -30, 34]],
  tank: [["Clean-grain elevator", [40, 40, 74], 40, 60], ["Grain tank", [128, 3, 166], 30, -36], ["Rotor", [120, 10, 114], 50, 60]],
};
