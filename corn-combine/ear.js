// An ear of corn in any position: husk leaves, kernels on their rows, and the cob beneath.
import { iso, pathOf } from "./iso-kit.js";
import * as G from "./lathe.js";
import { hash, clamp } from "./model.js";
const TAU = Math.PI * 2, LEAVES = 8, ROWS = 16;
const rk = (s) => 0.13 * Math.sqrt(Math.max(0.05, 1 - ((s - 0.35) / 0.72) ** 2));
const rc = (s) => rk(s) * 0.58;

// fine 0: a small neighbour, one or two paths. fine 1: every kernel.
export function earSvg({ at, axis, spin = 0, husk = 0, shed = 0, broken = 0 }, P, { len = 10, fine = 0, cls = "" } = {}) {
  const F = G.frameAlong(at, axis), Vw = G.viewOf(P), out = [];
  const gap = (s) => broken * 0.13 * (s < 0.34 ? -1 : s < 0.67 ? 0 : 1);
  const pt = (s, r, a, g = 0) => iso(G.pointOf(F, (s - 0.5 + g) * len, r * len, a), P);
  const face = (a) => G.dot3(G.radialOf(F, a), Vw);
  const body = (s0, s1, radius, steps = fine ? 9 : 4, g = 0) => {
    const pts = [], n = fine ? 18 : 10;
    for (let i = 0; i <= steps; i++) { const s = s0 + ((s1 - s0) * i) / steps; for (let j = 0; j < n; j++) pts.push(pt(s, radius(s), (j / n) * TAU, g)); }
    return pathOf(G.hullOf(pts), true);
  };
  if (husk < 0.05 && !fine) {
    let veins = "";
    for (let i = 0; i < 6; i++) { const a = spin + (i / 6) * TAU; if (face(a) > 0.15) veins += pathOf([0, 0.35, 0.7, 1.03].map((s) => pt(s, rk(s) + 0.012, a))); }
    return `<g class="ear ${cls}"><path class="husk" d="${body(0, 1.05, (s) => rk(s) + 0.012)}"/><path class="vein" d="${veins}"/></g>`;
  }
  // Cob, whole or in three pieces.
  const parts = broken > 0.02 ? [[0, 0.33], [0.35, 0.66], [0.68, 1]] : [[0, 1]];
  if (shed > 0.02 || fine) for (const [a, b] of parts) {
    const m = (a + b) / 2;
    out.push(`<path class="cob" d="${body(a, b, rc, undefined, gap(m))}"/>`);
    if (fine && shed > 0.02) { let pits = ""; for (let i = 0; i < 12; i++) { const t = spin + (i / 12) * TAU; if (face(t) > 0.12) for (let s = a + 0.03; s < b; s += 0.045) { const [x, y] = pt(s, rc(s), t, gap(m)); pits += `M${x.toFixed(1)} ${y.toFixed(1)}h0`; } } out.push(`<path class="pit" d="${pits}"/>`); }
  }
  if (shed < 0.98) {
    if (!fine) {
      if (shed < 0.6) {
        let rows = "";
        for (let i = 0; i < 9; i++) { const a = spin + (i / 9) * TAU; if (face(a) > 0.1) rows += pathOf([0.04, 0.4, 0.75, 0.97].map((s) => pt(s, rk(s), a))); }
        out.push(`<path class="grain" d="${body(0, 1, rk)}"/><path class="rows" d="${rows}"/>`);
      } else {
        let dots = ""; for (let i = 0; i < 14; i++) if (hash(i + spin) > shed) { const a = spin + i * 2.4; if (face(a) > 0) { const [x, y] = pt((i + 0.5) / 14, rk(0.4), a); dots += `M${x.toFixed(1)} ${y.toFixed(1)}h0`; } }
        out.push(`<path class="kernels" d="${dots}"/>`);
      }
    } else {
      const n = 32, tone = ["", "", ""];
      if (shed < 0.02) out.push(`<path class="grain" d="${body(0, 1, rk)}"/>`);
      for (let i = 0; i < ROWS; i++) {
        const a = spin + (i / ROWS) * TAU, f = face(a); if (f < 0.02) continue;
        for (let j = 0; j < n; j++) {
          if (hash(i * 41 + j * 3.7) * 0.75 + 0.25 * Math.abs(j / n - 0.4) < shed) continue;
          const s0 = (j + 0.08) / n, s1 = (j + 0.92) / n, w = (TAU / ROWS) * 0.42, g = gap(s0), r0 = rk(s0), r1 = rk(s1);
          tone[f > 0.8 ? 2 : f > 0.45 ? 1 : 0] += pathOf([pt(s0, r0, a - w, g), pt(s1, r1, a - w, g), pt(s1, r1, a + w, g), pt(s0, r0, a + w, g)], true);
        }
      }
      tone.forEach((d, i) => d && out.push(`<path class="k${i}" d="${d}"/>`));
    }
  }
  // Husk leaves, the far ones first. A leaf opens from the tip, then tears off at the butt.
  const list = [];
  for (let i = 0; i < LEAVES; i++) {
    const order = (i * 3) % LEAVES, open = clamp(husk * LEAVES - order); if (open >= 1) continue;
    list.push({ a: spin + (i / LEAVES) * TAU, open });
  }
  for (const { a, open } of list.sort((p, q) => face(p.a) - face(q.a))) {
    if (face(a) < -0.55 && open < 0.1) continue;
    const n = fine ? 9 : 4, L = [], R = [], M = [];
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * 1.06, w = 0.62 * Math.sqrt(Math.max(0, 1 - (i / n) ** 5)), r = rk(Math.min(1, s)) + 0.014 + open * s * s * 0.42;
      L.push(pt(s - open * s * s * 0.25, r, a - w)); R.push(pt(s - open * s * s * 0.25, r, a + w)); M.push(pt(s - open * s * s * 0.25, r, a));
    }
    out.push(`<path class="husk" d="${pathOf([...L, ...R.reverse()], true)}"/>`);
    if (fine) out.push(`<path class="vein" d="${pathOf(M)}"/>`);
  }
  return `<g class="ear ${cls}">${out.join("")}</g>`;
}
