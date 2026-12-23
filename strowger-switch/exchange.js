// Every part of the drawing, in world units: x along the shelf, y toward the viewer, z up.
import * as k from "./iso-kit.js";
import * as G from "./lathe.js";
import { busyTrunks } from "./model.js";

export const WIDTH = 1240, HEIGHT = 610;
const AZ = 70, RAD = Math.PI / 180;
const BASE = { x: -300, y: -66, w: 704, d: 134, r: 10 };
export const X = { F: -110, S: 22, C: 154 };
const PHONE = { a: -254, b: 354 };
const PED = 4, BANK_Z = 14, BANK_H = 49, R0 = 30, R1 = 37, PITCH = 4.5;
const PLATE_Y = -11, PLATE_Z = 67, PLATE_TOP = 172;
const HUB = [74, 121], HUB_R = 6.4;
export const P = k.fitProjection([...k.boxCorners(BASE, -18, 0), [X.C, -11, PLATE_TOP + 4], [X.F, -11, PLATE_TOP + 4]], WIDTH, HEIGHT, { pad: 24, azimuth: AZ });

const S = k.solidSvg, L = k.lineSvg, D = k.dotsSvg;
const at = (x, y, z) => k.iso([x, y, z], P);
const line = (...pts) => k.pathOf(pts.map((p) => k.iso(p, P)));
const slab = (x, y, w, d, r, z, h, style = {}, bevel = 0, steps = 4) => S(k.slabOf({ x, y, w, d, r }, z, h, P, steps, bevel), { tone: "mid", ...style });
const can = (x, y, r, z, h, style = {}, steps = 28, bevel = 0) => S(k.cylinder(x, y, r, z, h, P, steps, bevel), { tone: "mid", ...style });
const screws = (pts, z, r = 0) => (r ? L(pts.map(([x, y]) => k.ring(x, y, r, z, P, 14)).join(""), { tone: "lo" }) : "") + D(pts.map(([x, y]) => at(x, y, z)), { size: 0.7 });
const onFront = (x, y, z, text, size, tone = "hi") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor: "middle" });
const onFloor = (x, y, z, text, size, tone = "hi") => k.faceTextSvg(k.topMatrix([x, y], z, P), text, { size, tone, anchor: "middle" });
const part = (name, body = "", cls = "") => `<g data-part="${name}"${cls ? ` class="${cls}"` : ""}>${body}</g>`;

export const levelZ = (level) => BANK_Z + 4 + (level - 1) * PITCH;
const angleOf = (contact) => (190 + (contact - 1) * (120 / 9)) * RAD;
const polar = (cx, r, a) => [cx + r * Math.cos(a), r * Math.sin(a)];
const arc = (cx, r, a0, a1, z, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const [x, y] = polar(cx, r, a0 + ((a1 - a0) * i) / n); return at(x, y, z); });

// A curved bank seen from its hollow side: inner wall, top and the two cut ends.
function bank(cx) {
  const a0 = 182.5 * RAD, a1 = 317.5 * RAD, z0 = BANK_Z, z1 = BANK_Z + BANK_H, n = 27;
  const shades = ["", "", "", ""];
  let fill = "";
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, m = (a + b) / 2;
    const [ax, ay] = polar(cx, R0, a), [bx, by] = polar(cx, R0, b);
    const face = k.pathOf([at(ax, ay, z0), at(bx, by, z0), at(bx, by, z1), at(ax, ay, z1)], true);
    const light = (Math.cos(m) * Math.sin(AZ * RAD) - Math.sin(m) * Math.cos(AZ * RAD) + 1) / 2;
    shades[Math.max(0, Math.min(3, Math.floor(light * 4)))] += face; fill += face;
  }
  const end = (a) => { const [x0, y0] = polar(cx, R0, a), [x1, y1] = polar(cx, R1, a); return k.pathOf([at(x0, y0, z0), at(x1, y1, z0), at(x1, y1, z1), at(x0, y0, z1)], true); };
  const top = k.pathOf([...arc(cx, R0, a0, a1, z1), ...arc(cx, R1, a1, a0, z1)], true);
  shades[3] += end(a0); shades[2] += end(a1);
  const outline = top + end(a0) + end(a1) + k.pathOf(arc(cx, R0, a0, a1, z0));
  let seams = "", pads = "";
  for (let i = 1; i < 10; i++) seams += k.pathOf(arc(cx, R0, a0, a1, levelZ(i) + PITCH / 2 + 0.6));
  for (let lv = 1; lv <= 10; lv++) for (let c = 1; c <= 10; c++) pads += pad(cx, lv, c);
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lv) => { const [x, y] = polar(cx, R1 + 4, a0); return onFront(x, y, levelZ(lv) - 0.8, String(lv % 10), 3.6, "mid"); }).join("");
  const feet = [200, 250, 300].map((a) => { const [x, y] = polar(cx, 33.5, a * RAD); return can(x, y, 2.6, PED, BANK_Z - PED, {}, 16); }).join("");
  const bolts = D([192, 221, 250, 279, 308].map((a) => { const [x, y] = polar(cx, 33.5, a * RAD); return at(x, y, z1); }), { size: 1 });
  return feet + S({ fill: fill + top + end(a0) + end(a1), shades, top, crease: "", outline }, { tone: "mid", inner: L(seams, { tone: "faint" }) + `<path class="pads" d="${pads}"/>` }) + bolts + digits;
}
export function pad(cx, level, contact) {
  const a = angleOf(contact), w = 3.1 * RAD, z = levelZ(level), pts = [[a - w, z - 1], [a + w, z - 1], [a + w, z + 1.4], [a - w, z + 1.4]];
  return k.pathOf(pts.map(([t, h]) => { const [x, y] = polar(cx, R0, t); return at(x, y, h); }), true);
}

function coil(x, z, r, h, turns = 5) {
  let wound = "";
  for (let i = 1; i <= turns; i++) wound += k.sideArc(x, -3, r, z + 1.4 + ((h - 2.8) * i) / (turns + 1), P, 18);
  return can(x, -3, r + 1.3, z, 1.4) + can(x, -3, r, z + 1.4, h - 2.8, { crease: "none" }) + L(wound, { tone: "lo" }) + can(x, -3, r + 1.3, z + h - 1.4, 1.4) + can(x, -3, 1.6, z + h, 0.8, {}, 12);
}
const RELAY_X = [-36, -20, 21, 37];
const RELAYS = { F: ["A", "E", "F", "D"], S: ["A", "B", "C", "E", "", "F", "", ""], C: ["A", "B", "C", "E", "K", "G", "F", "D"] };
function relays(key) {
  const cx = X[key];
  return RELAYS[key].map((name, i) => {
    if (!name) return "";
    const x = cx + RELAY_X[i % 4], z = i < 4 ? 152 : 129;
    const springs = [0, 1.3, 2.6].map((h) => line([x + 5.6, 1, z + 5 + h], [x + 5.6, -9, z + 5 + h])).join("");
    return L(springs, { tone: "mid", free: true }) + coil(x, z, 3.9, 9, 4) +
      part(`${key}.${name}`, `<g class="arm">${slab(x - 6, -8, 12, 10, 1, z + 9.6, 1.5, { tone: "hi" })}${onFloor(x, -0.7, z + 11.1, name, 7.4)}</g>`, "relay");
  }).join("");
}

function frame(key) {
  const cx = X[key], out = [];
  out.push(slab(cx - 50, PLATE_Y - 4, 100, 4, 1.5, PLATE_Z, PLATE_TOP - PLATE_Z, { inner: L(k.sideSeam({ x: cx - 50, y: PLATE_Y - 4, w: 100, d: 4, r: 1.5 }, 124, P, 4), { tone: "faint" }) }, 0.7));
  out.push(D([[-46, 70], [46, 70], [-46, 168], [46, 168], [-46, 121], [46, 121]].map(([x, z]) => at(cx + x, PLATE_Y, z)), { size: 0.9 }));
  // Guide slot behind the shaft.
  out.push(L(k.pathOf([[-3, 76], [3, 76], [3, 169], [-3, 169]].map(([x, z]) => at(cx + x, PLATE_Y, z)), true), { tone: "lo" }));
  out.push(coil(cx - 31, 84, 7, 18, 8), onFront(cx - 31, PLATE_Y, 69.8, "UP", 5, "hi"));
  out.push(coil(cx + 24, 84, 5.4, 14, 6), onFront(cx + 24, PLATE_Y, 69.8, "TURN", 5, "hi"));
  out.push(coil(cx + 42, 84, 3.9, 10, 4), onFront(cx + 42, PLATE_Y, 69.8, "FREE", 4.6, "hi"));
  return out.join("");
}

// Shaft, wiper and toothed hub. Only this is redrawn as a switch steps.
function lower(key, z, r, live) {
  const cx = X[key], h = z * PITCH, wz = levelZ(z), a = angleOf(r), out = [];
  const dir = [Math.cos(a), Math.sin(a)], side = [-dir[1], dir[0]];
  const quad = (r0, r1, w0, w1) => [[r0, -w0], [r1, -w1], [r1, w1], [r0, w0]].map(([u, w]) => [cx + dir[0] * u + side[0] * w, dir[1] * u + side[1] * w]);
  const tone = live ? { lit: true, className: "live" } : { tone: "hi", crease: "lo" };
  out.push(can(cx, 0, 1.3, PED, 62, { crease: "none" }, 12), can(cx, 0, 5, PED, 3));
  out.push(S(k.extrude(quad(3, 29.6, 2.4, 1), wz - 0.8, 1.4, P), tone));
  out.push(can(cx, 0, 2.6, wz - 5, PLATE_Z - wz + 6, { crease: "none", tone: "hi" }, 20));
  out.push(can(cx, 0, 4.6, wz - 2.2, 4.6, { tone: "hi", crease: "lo" }, 22), D([at(cx, 4.6, wz)], { size: 0.8 }));
  const cord = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; cord.push(at(cx + 13 - 9 * t * t, 13 - 10 * t, PED + 2 + (wz - PED - 2) * t - 5 * Math.sin(Math.PI * t))); }
  out.push(can(cx + 13, 13, 2.2, PED, 2.4, {}, 14), `<path class="cord${live ? " live" : ""}" d="${k.pathOf(cord)}"/>`);
  return out.join("");
}
function upper(key, z, r) {
  const cx = X[key], h = z * PITCH, z0 = HUB[0] + h, z1 = HUB[1] + h, out = [];
  if (h > 0.05) out.push(can(cx, 0, 2.6, PLATE_Z + 5, h + 2, { crease: "none", tone: "hi" }, 20));
  out.push(can(cx, 0, HUB_R, z0, z1 - z0, { tone: "hi", crease: "lo" }, 36));
  // Rack rings on the left for the lifting pawl, ribs on the right for the turning pawl.
  let rings = "", ribs = "";
  const mid = AZ * RAD;
  for (let i = 1; i <= 10; i++) rings += k.pathOf(arc(cx, HUB_R, mid, mid + 88 * RAD, z0 + i * PITCH - 1, 8));
  const turn = (r * 120) / 9;
  for (let i = 0; i < 27; i++) {
    const a = ((i * 120) / 9 + turn) % 360, off = ((a - AZ + 540) % 360) - 180;
    if (off > -86 && off < 0) { const [x, y] = polar(cx, HUB_R, a * RAD); ribs += line([x, y, z0], [x, y, z1]); }
  }
  out.push(L(rings, { tone: "mid" }), L(line([...polar(cx, HUB_R, mid), z0], [...polar(cx, HUB_R, mid), z1]) + ribs, { tone: "mid" }));
  out.push(can(cx, 0, 2, z1, 4, {}, 16), can(cx, 0, 3.4, z1 + 4, 1.6, {}, 18));
  return out.join("");
}
function pawls(key) {
  const cx = X[key];
  return part(`${key}.v`, `<g class="arm">${slab(cx - 38, -6, 32, 6, 1, 103.4, 2, { tone: "hi" })}</g>`, "magnet up") +
    part(`${key}.m`, `<g class="arm">${slab(cx + 5.8, -6, 25, 6, 1, 99.4, 2, { tone: "hi" })}</g>`, "magnet turn") +
    part(`${key}.x`, `<g class="arm">${slab(cx + 37, -7, 10, 8, 1, 95.4, 1.6, { tone: "hi" })}</g>`, "magnet free");
}
function unit(key, title) {
  const cx = X[key], out = [];
  out.push(slab(cx - 52, -46, 104, 66, 3, 0, PED, {}, 0.7), screws([[cx - 48, -42], [cx + 48, -42], [cx - 48, 16], [cx + 48, 16]], PED, 1.6));
  out.push(bank(cx), `<g data-part="${key}.marks"></g>`);
  for (const x of [cx - 47, cx + 47]) out.push(can(x, -13, 4.4, PED, 2), can(x, -13, 2.8, PED + 2, PLATE_Z - PED - 2, { crease: "none" }, 18));
  out.push(frame(key), `<g data-part="${key}.lower"></g>`);
  out.push(slab(cx - 9, PLATE_Y, 18, 19, 3, PLATE_Z, 5, {}, 0.6), screws([[cx - 6, 5], [cx + 6, 5]], PLATE_Z + 5));
  out.push(`<g data-part="${key}.upper"></g>`, relays(key), pawls(key));
  return part(`unit.${key}`, out.join(""));
}

function phone(px, id) {
  const py = 2, z = 0, out = [], F = G.frameOf([px, py, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  out.push(`<path class="iso-halo soft" d="${k.haloOf({ x: px - 24, y: py - 19, w: 48, d: 42, r: 5 }, 0, 0.1, P)}"/>`);
  const body = [[-17, 1.5], [21, 1.5], [21, 6], [2, 27], [-13, 27], [-17, 20]];
  for (const [x, y] of [[-17, -12], [17, -12], [-17, 16], [17, 16]]) out.push(can(px + x, py + y, 2.4, 0, 1.6, {}, 14));
  out.push(S(G.prismOf(F, body, -21, 21, P), { tone: "hi", crease: "mid" }));
  const T = G.frameAlong([px, py + 11.5, z + 16.5], [0, 0.741, 0.671]);
  out.push(S(G.disc(0, 1.2, 12, T, P), { tone: "mid", crease: "lo" }));
  out.push(`<g data-part="${id}.dial"></g>`);
  for (const x of [-15, 15]) out.push(slab(px + x - 3, py - 11, 6, 10, 1, 27, 3.4));
  const H = G.frameOf([px, py - 6, z + 34], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const cap = (x) => can(px + x, py - 6, 6, 28.4, 5, { tone: "hi", crease: "lo" }, 28) + can(px + x, py - 6, 4.4, 33.4, 2.4, { tone: "hi", crease: "lo" }, 24);
  out.push(part(`${id}.handset`, cap(-19) + S(G.disc(-19, 19, 2.9, H, P), { tone: "hi", crease: "lo" }) + cap(19)));
  return part(`unit.${id}`, out.join(""));
}
const turned = G.frameAlong([0, 0, 0], [0, 0.741, 0.671]);
function dial(px, units) {
  const T = { ...turned, o: [px, 2 + 11.5, 16.5] }, out = [S(G.disc(1.2, 2.2, 10.6, T, P), { tone: "hi", crease: "lo" })];
  let holes = "";
  for (let n = 1; n <= 10; n++) { const a = (150 - (n - 1) * 28 + units * 28) * RAD, F = { ...T, o: G.pointOf(T, 2.2, 7.7, a) }; holes += G.circleOf(F, 0, 1.75, P, 16); }
  out.push(`<path class="holes" d="${holes}"/>`, L(G.circleOf(T, 2.2, 4.2, P), { tone: "mid" }));
  const stop = (206 * RAD);
  out.push(L(k.pathOf([k.iso(G.pointOf(T, 2.6, 12, stop), P), k.iso(G.pointOf(T, 2.6, 7.4, stop), P)]), { tone: "lit", free: true, className: "stop" }));
  return out.join("");
}

function bells(px, id) {
  const x = px - 20, y = 37, out = [slab(x, y, 40, 20, 2, 0, 9, { inner: L(k.sideSeam({ x, y, w: 40, d: 20, r: 2 }, 2.5, P, 4), { tone: "faint" }) }, 0.6)];
  const gong = (gx) => {
    const F = G.frameAlong([gx, y + 10, 11], [0, 0, 1]), profile = [[0, 7.4]];
    for (let i = 1; i <= 6; i++) { const t = (i / 6) * 80 * RAD; profile.push([6.4 * Math.sin(t), 7.4 * Math.cos(t), 1]); }
    return can(gx, y + 10, 1.6, 9, 2, {}, 12) + S(G.solidOf(profile, F, P), { tone: "hi", crease: "none", className: "gong" }) + D([at(gx, y + 10, 17.6)], { size: 1.1, tone: "hi" });
  };
  out.push(gong(px - 10), part(`${id}.clapper`), gong(px + 10));
  if (id === "b") {
    const wave = (gx, s) => [9, 13, 17].map((r) => { const [cx, cy] = at(gx, y + 10, 14), pts = []; for (let i = -4; i <= 4; i++) { const t = (i / 4) * 0.55; pts.push([cx + s * r * 1.9 * Math.cos(t), cy + r * 1.9 * Math.sin(t)]); } return k.pathOf(pts); }).join("");
    out.push(part("waves", L(wave(px - 10, -1) + wave(px + 10, 1), { tone: "lit", free: true, className: "wave" })));
  }
  return part(`bells.${id}`, out.join(""));
}
function clapper(px, swing) {
  const y = 47;
  return `<path class="iso-line rod" data-tone="hi" d="${line([px, y, 9], [px + swing * 2.2, y, 16])}"/>` + D([at(px, y, 9)], { size: 1.2 }) + S(G.sphereOf([px + swing * 2.2, y, 16.5], 1.5, P, { steps: 18 }), { tone: "hi" });
}
// Ringing machine: a small motor-generator with a cam wheel that lets two seconds in six through.
const GEN = { x: 248, y: 20, z: 13 };
function ringer() {
  const { x, y, z } = GEN, F = G.frameAlong([x, y, z], [0, 1, 0]), out = [];
  out.push(slab(x - 23, y - 22, 46, 38, 2.5, 0, 3, {}, 0.5), screws([[x - 19, y - 18], [x + 19, y - 18], [x - 19, y + 12], [x + 19, y + 12]], 3, 1.4));
  out.push(slab(x - 9, y - 19, 18, 22, 1, 3, 3), S(G.disc(-20, 4, 9.6, F, P), { tone: "hi", crease: "lo" }));
  let fins = "";
  for (let i = 0; i < 7; i++) fins += G.arcOf(F, -17 + i * 3, 9.6, P);
  out.push(L(fins, { tone: "lo" }), S(G.disc(4, 7, 2, F, P)), S(G.disc(7, 10, 8.4, F, P), { tone: "hi", crease: "lo" }));
  out.push(`<g data-part="ringer.cam"></g>`);
  out.push(can(x + 17, y + 8, 1.8, 3, 21, { crease: "none" }, 14), part("ringer.finger", `<g class="arm">${slab(x - 2, y + 6, 21, 4, 0.8, 23.4, 1.6, { tone: "hi" })}</g>`, "magnet"));
  out.push(slab(x - 26, 43, 52, 13, 1.5, 0, 0.8, { tone: "lo" }), onFloor(x, 52.6, 0.8, "RINGING", 8.4));
  return part("unit.ringer", out.join(""));
}
function cam(seconds) {
  const F = G.frameAlong([GEN.x, GEN.y, GEN.z], [0, 1, 0]), top = G.angleToward(F, [0, 0, 1]), turn = (seconds / 6) * 2 * Math.PI, pts = [k.iso(G.pointOf(F, 10, 0, 0), P)];
  for (let i = 0; i <= 20; i++) pts.push(k.iso(G.pointOf(F, 10, 8.2, top - turn + (i / 20) * (2 * Math.PI / 3)), P));
  return `<path class="lobe" d="${k.pathOf(pts, true)}"/>` + L(G.circleOf(F, 10, 8.2, P) + G.circleOf(F, 10, 2, P), { tone: "mid" });
}
function lineBox(x, id, names) {
  const out = [slab(x, -58, 30, 18, 2, 0, 5, {}, 0.5)];
  names.forEach((name, i) => {
    const cx = x + 8 + i * 14, y = -49;
    out.push(can(cx, y, 4.8, 5, 1.2), can(cx, y, 3.9, 6.2, 9, { crease: "none" }), L([8, 10, 12, 14].map((z) => k.sideArc(cx, y, 3.9, z, P, 14)).join(""), { tone: "lo" }), can(cx, y, 4.8, 15.2, 1.2));
    out.push(part(`${id}.${name}`, `<g class="arm">${slab(cx - 6, y - 5, 12, 10, 1, 17.6, 1.4, { tone: "hi" })}${onFloor(cx, y + 2.3, 19, name, 6.6)}</g>`, "relay"));
  });
  return part(`unit.${id}`, out.join(""));
}

const ROUTES = {
  1: [[[-233, 2], [-205, 2], [-205, -40]], [[-181, -50], [X.F, -50], [X.F, -46]]],
  2: [[[X.F + 40, 20], [X.F + 40, 46], [X.S - 40, 46], [X.S - 40, 20]]],
  3: [[[X.S, -46], [X.S, -54], [X.S + 66, -54], [X.S + 66, 46], [X.C - 40, 46], [X.C - 40, 20]]],
  4: [[[X.C, -46], [X.C, -50], [284, -50]], [[299, -40], [299, 2], [333, 2]]],
  7: [[[226, 14], [204, 14]]],
};
const cables = () => Object.entries(ROUTES).map(([n, runs]) => {
  const d = runs.map((run) => k.pathOf(run.map(([x, y]) => at(x, y, 0.6)))).join("");
  return part(`cable.${n}`, `<path class="cable" d="${d}"/><path class="core" d="${d}"/>`);
}).join("");

function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(BASE, -18, 13, P)}"/>`];
  for (const [x, y] of [[-280, -48], [-280, 50], [382, -48], [382, 50]]) out.push(can(x, y, 8, -18, 6));
  out.push(slab(BASE.x, BASE.y, BASE.w, BASE.d, BASE.r, -12, 12, { inner: L(k.sideSeam(BASE, -8.5, P, 8), { tone: "faint" }) }, 1.6, 8));
  out.push(L(k.planOutline(k.insetPlan(BASE, 4), 0, P), { tone: "faint" }), screws(k.corners(BASE, 11), 0, 2.4));
  const tag = (x, w, text) => slab(x - w / 2, 27, w, 13, 1.5, 0, 0.8, { tone: "lo" }) + screws([[x - w / 2 + 2.5, 33.5], [x + w / 2 - 2.5, 33.5]], 0.8) + onFloor(x, 36.6, 0.8, text, 8.4);
  out.push(tag(X.F, 70, "LINE FINDER"), tag(X.S, 58, "SELECTOR"), tag(X.C, 68, "CONNECTOR"));
  out.push(`<g data-part="tag.a">${onFloor(PHONE.a + 38, 30, 0, "257", 12)}</g>`, `<g data-part="tag.b">${onFloor(PHONE.b - 57, 24, 0, "", 12)}</g>`);
  return out.join("");
}

export const machine = () => k.figureSvg({
  width: WIDTH, height: HEIGHT,
  label: "A model telephone exchange on a shelf. A calling telephone on the left is wired to three tall Strowger switches in a row: a line finder, a selector and a connector. Each has a curved bank of one hundred contacts, a shaft that rises and turns, magnets and relays. A small ringing generator feeds the connector, which is wired to a second telephone with a bell on the right.",
  body: [base(), cables(), lineBox(-211, "line1", ["L", "CO"]), phone(PHONE.a, "a"), bells(PHONE.a, "a"), unit("F"), unit("S"), unit("C"), ringer(), lineBox(284, "line2", ["L", "CO"]), phone(PHONE.b, "b"), bells(PHONE.b, "b")],
});

// Writes a state from the model into the drawing, touching only what changed.
export function mount(stage) {
  stage.innerHTML = machine();
  const parts = Object.fromEntries([...stage.querySelectorAll("[data-part]")].map((el) => [el.dataset.part, el]));
  const memo = {};
  const put = (name, key, make) => { if (memo[name] !== key) { memo[name] = key; parts[name].innerHTML = make(); } };
  const flag = (name, cls, on) => { const id = name + cls; if (memo[id] !== on) { memo[id] = on; parts[name].classList.toggle(cls, on); } };
  const lift = (h) => k.translateAlong(P, [0, 0, h]);
  const move = (name, text) => { if (memo[`${name}~`] !== text) { memo[`${name}~`] = text; parts[name].setAttribute("transform", text); } };
  return {
    parts,
    draw(s, call, time) {
      const joined = { F: s.path >= 2, S: s.path >= 3, C: s.path >= 4 };
      for (const key of ["F", "S", "C"]) {
        const sw = s[key], live = joined[key] && s.loop === 1;
        const id = `${sw.z.toFixed(3)}|${sw.r.toFixed(3)}|${live}`;
        put(`${key}.lower`, id, () => lower(key, sw.z, sw.r, live));
        put(`${key}.upper`, id, () => upper(key, sw.z, sw.r));
        for (const name of Object.keys(sw)) if (/^[A-Zvmx]$/.test(name)) flag(`${key}.${name}`, "on", sw[name] === 1);
      }
      flag("line1.L", "on", s.L === 1); flag("line1.CO", "on", s.CO === 1); flag("line2.CO", "on", s.CO2 === 1);
      const want = { F: s.L || s.CO, C: s.C.r > 0.5 };
      put("F.marks", `${!!want.F}`, () => (want.F ? `<path class="pad-live" d="${pad(X.F, +call.caller[1] || 10, +call.caller[2] || 10)}"/>` : ""));
      put("S.marks", `${call.number}${call.blocked}${s.path >= 3}`, () => {
        let red = "";
        for (let lv = 1; lv <= 10; lv++) for (let c = 1; c <= (call.blocked && lv === call.level ? 10 : busyTrunks(lv)); c++) red += pad(X.S, lv, c);
        return `<path class="pad-busy" d="${red}"/>` + (s.path >= 3 ? `<path class="pad-live" d="${pad(X.S, call.level, call.free)}"/>` : "");
      });
      const tested = s.C.K || s.C.G;
      put("C.marks", `${call.number}${tested}${call.busy}`, () => (tested ? `<path class="${call.busy ? "pad-busy" : "pad-live"}" d="${pad(X.C, +call.number[1] || 10, +call.number[2] || 10)}"/>` : ""));
      for (let n = 1; n <= 4; n++) flag(`cable.${n}`, "live", s.path >= n && (n === 4 ? s.talk === 1 : s.loop === 1));
      const fed = s.ring === 1;
      flag("cable.4", "fed", fed); flag("cable.7", "fed", fed); flag("ringer.finger", "on", s.cam % 6 < 2 && s.C.K === 1 && s.C.F === 0);
      put("ringer.cam", s.cam.toFixed(2), () => cam(s.cam));
      move("a.handset", lift(26 * (1 - s.hook))); move("b.handset", lift(26 * (1 - s.hook2)));
      put("a.dial", s.dial.toFixed(2), () => dial(PHONE.a, s.dial)); put("b.dial", "0", () => dial(PHONE.b, 0));
      const swing = s.wave;
      put("b.clapper", swing.toFixed(2), () => clapper(PHONE.b, swing)); put("a.clapper", "0", () => clapper(PHONE.a, 0));
      flag("waves", "on", s.ring === 1); flag("bells.b", "ringing", s.ring === 1);
      put("tag.b", call.number, () => onFloor(PHONE.b - 57, 24, 0, call.number, 12));
    },
  };
}

// What the camera frames when it follows the action.
const BOXES = {
  phone: [-292, -58, 0, -170, 60, 66], F: [X.F - 54, -48, 0, X.F + 54, 44, 176], S: [X.S - 54, -48, 0, X.S + 54, 44, 176], C: [X.C - 54, -48, 0, X.C + 54, 44, 176],
  bell: [206, -58, 0, 396, 60, 66],
};
export function focus(name, aspect) {
  let x0 = 0, y0 = 0, x1 = WIDTH, y1 = HEIGHT;
  if (BOXES[name]) {
    const [a, b, c, d, e, f] = BOXES[name], pts = k.boxCorners({ x: a, y: b, w: d - a, d: e - b }, c, f).map((p) => k.iso(p, P));
    x0 = Math.min(...pts.map((p) => p[0])) - 10; x1 = Math.max(...pts.map((p) => p[0])) + 10; y0 = Math.min(...pts.map((p) => p[1])) - 10; y1 = Math.max(...pts.map((p) => p[1])) + 10;
  }
  let w = x1 - x0, h = y1 - y0;
  if (w / h < aspect) { x0 -= (h * aspect - w) / 2; w = h * aspect; } else { y0 -= (w / aspect - h) / 2; h = w / aspect; }
  return [x0, y0, w, h];
}
