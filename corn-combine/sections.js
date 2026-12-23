// Three working sections: end-on views the big drawing can't show, each with settings to try.
import { hash, clamp, mix, ease } from "./model.js";
const f1 = (v) => v.toFixed(1), TAU = Math.PI * 2;
const path = (pts, close) => pts.map(([x, y], i) => `${i ? "L" : "M"}${f1(x)} ${f1(y)}`).join("") + (close ? "Z" : "");
const label = (x, y, t, a = "start") => `<text x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;

// An ear seen end-on: husk, kernels on 16 rows, cob. r in pixels.
function earEnd(x, y, r, { husk = 0, left = 1, spin = 0, cob = 0.55 }) {
  const n = 16, rc = r * cob; let ks = "", leaves = "";
  for (let i = 0; i < n; i++) if (hash(i * 3.3 + 1) < left) {
    const a = spin + (i / n) * TAU, w = (TAU / n) * 0.44, p = (q, b) => [x + q * Math.cos(b), y + q * Math.sin(b)];
    ks += path([p(rc, a - w * 0.8), p(r * 0.93, a - w), p(r, a - w * 0.5), p(r, a + w * 0.5), p(r * 0.93, a + w), p(rc, a + w * 0.8)], true);
  }
  if (husk > 0) for (let i = 0; i < 6; i++) if (i / 6 < husk) {
    const a0 = spin + (i / 6) * TAU, pts = []; for (let j = 0; j <= 8; j++) { const b = a0 + (j / 8) * 1.35, q = r + 2.5 + j * 0.55; pts.push([x + q * Math.cos(b), y + q * Math.sin(b)]); }
    leaves += path(pts);
  }
  return `<circle class="cob" cx="${f1(x)}" cy="${f1(y)}" r="${f1(rc)}"/><circle class="pith" cx="${f1(x)}" cy="${f1(y)}" r="${f1(rc * 0.45)}"/><path class="k1" d="${ks}"/><path class="leafline" d="${leaves}"/>`;
}

// 1. Along the row: two plates, two rolls, one stalk. 34 px to the inch.
export function snap(svg, t, { gap }) {
  const U = 34, STALK = 1, BUTT = 1.75, cx = 200, deck = 176, cycle = 4.2, u = (t % cycle) / cycle, jam = gap < STALK, wide = gap >= BUTT - 0.1;
  const g = (gap * U) / 2, fall = jam ? 8 * ease(u * 6) : 560 * clamp((u - 0.08) / 0.8), out = [];
  const butt0 = -40, stop = wide ? deck + 26 : deck - 3, butt = Math.min(butt0 + fall, stop), hit = !jam && butt0 + fall >= stop, since = hit ? (butt0 + fall - stop) / 560 : 0;
  const turn = jam ? 0 : (t * 5) % TAU, R = 50, ry = 258;
  // Stalk above the plates, squeezed flat between the rolls, crushed below.
  const top = Math.max(-20, -360 + fall), w = (STALK * U) / 2;
  if (top < ry) {
    out.push(`<clipPath id="stalk-top"><rect x="0" y="${f1(top)}" width="400" height="330"/></clipPath><g clip-path="url(#stalk-top)">`);
    out.push(`<path class="stalkbody" d="${path([[cx - w, -20], [cx + w, -20], [cx + w * (jam ? 1 : 0.95), deck + 14], [cx + 5, ry - 14], [cx + 5, ry + 16], [cx - 5, ry + 16], [cx - 5, ry - 14], [cx - w * (jam ? 1 : 0.95), deck + 14]], true)}"/>`);
    let nodes = ""; for (let i = -6; i < 6; i++) { const y = i * 78 + fall + 30; if (y > top + 6 && y < deck + 8) nodes += `M${cx - w} ${f1(y)}h${2 * w}`; } out.push(`<path class="node" d="${nodes}"/></g>`);
  }
  const zig = Array.from({ length: 6 }, (_, i) => [cx + (i % 2 ? 13 : -13) * (i / 5) - (i === 0 ? 0 : 2), ry + 16 + i * 9]); if (!jam) out.push(`<path class="crush" d="${path(zig)}"/>`);
  for (const s of [-1, 1]) {
    const x = cx + s * (R + 7), pts = []; for (let i = 0; i < 8; i++) { const a = s * -turn + (i / 8) * TAU + (s > 0 ? TAU / 16 : 0); pts.push([x + 38 * Math.cos(a - 0.16), ry + 38 * Math.sin(a - 0.16)], [x + (R + 4) * Math.cos(a), ry + (R + 4) * Math.sin(a)], [x + 38 * Math.cos(a + 0.16), ry + 38 * Math.sin(a + 0.16)]); }
    out.push(`<path class="metal" d="${path(pts, true)}"/><circle class="metal dark" cx="${x}" cy="${ry}" r="13"/>`);
    const a = s > 0 ? [2.4, 0.9] : [0.74, 2.24], q = (b, r = 28) => [x + r * Math.cos(-b), ry + r * Math.sin(-b)], arc = Array.from({ length: 9 }, (_, i) => q(mix(a[0] - (s > 0 ? 1.5 : -1.5), a[0], i / 8))), e = arc[8], d = arc[7], an = Math.atan2(e[1] - d[1], e[0] - d[0]);
    out.push(`<path class="arrow" d="${path(arc)}M${f1(e[0] - 8 * Math.cos(an - 0.6))} ${f1(e[1] - 8 * Math.sin(an - 0.6))}L${f1(e[0])} ${f1(e[1])}L${f1(e[0] - 8 * Math.cos(an + 0.6))} ${f1(e[1] - 8 * Math.sin(an + 0.6))}"/>`);
    out.push(`<rect class="metal lit" x="${f1(s > 0 ? cx + g : cx - g - 118)}" y="${deck}" width="118" height="9" rx="2"/>`);
  }
  // The ear hangs from the stalk by its shank until its butt lands on the plates.
  const tip = hit && !wide ? ease(since / 0.13) : 0, ex = cx + w + (wide ? -8 : 13), hw = (BUTT * U) / 2;
  if (butt > -60) {
    const L = 190, prof = [[-0.62, 0], [-0.95, 0.06], [-1, 0.25], [-0.97, 0.5], [-0.8, 0.78], [-0.4, 0.97], [0, 1.02]], half = prof.map(([a, b]) => [a * hw, -b * L]), whole = [...half, ...half.slice().reverse().map(([a, b]) => [-a, b])];
    const slide = clamp((since - 0.2) / 0.12), chew = wide && hit ? Math.sin(t * 40) * 1.5 : 0;
    const body = `<path class="huskbody" d="${path(whole, true)}"/><path class="vein" d="${[-0.6, -0.2, 0.2, 0.6].map((a) => `M${a * hw * 0.8} -4Q${a * hw * 1.1} ${-L * 0.5} ${a * hw * 0.3} ${-L}`).join("")}"/>`;
    if (!hit) out.push(`<path class="shank" d="M${cx + w - 2} ${f1(butt + 16)}Q${cx + w + 10} ${f1(butt + 18)} ${f1(ex + 4)} ${f1(butt)}"/>`);
    out.push(`<g opacity="${f1(1 - slide)}" transform="translate(${f1(ex + tip * 6 + chew)} ${f1(butt - tip * hw * 0.75)}) rotate(${f1(8 + tip * 76)})">${body}</g>`);
    if (wide && hit) { let k = ""; for (let i = 0; i < 16; i++) { const v = (since * 3 + hash(i)) % 1; k += `M${f1(cx + 14 + (hash(i + 5) - 0.3) * 60 * v)} ${f1(deck + 40 + 130 * v * v)}h0`; } out.push(`<path class="loose" d="${k}"/>`); }
  }
  out.push(label(12, deck - 9, "Deck plate"), label(12, 322, "Stalk roll"), label(388, deck - 9, `Gap ${gap.toFixed(2)} in`, "end"));
  svg.innerHTML = out.join("");
  return jam ? ["Too tight", "The gap is narrower than this 1-inch stalk. The stalk wedges in the plates and breaks or tears out instead of sliding down."]
    : wide ? ["Too wide", "The butt of the ear drops through and touches the spinning rolls. They chew kernels off it, and that grain is lost on the ground. Farmers call it butt shelling."]
      : gap < 1.06 ? ["Barely enough", "This stalk only just fits. A slightly thicker one would wedge."] : ["Working", "The stalk slides through and the ear cannot. The pull of the rolls breaks the ear off its stem, and the gathering chain carries it away."];
}

// 2. Across the rotor: the ear rolls through a narrowing space. 30 px to the inch.
export function thresh(svg, t, { gap, rpm }) {
  const U = 30, cx = 200, R = 450, cy = -350, out = [], bottom = cy + R, COB = 1.1;
  const space = (a) => U * (gap + (2.35 - gap) * clamp((-a - 0.02) / 0.34) ** 1.1);       // wide where the ear enters
  const at = (a, r) => [cx + r * Math.sin(a), cy + r * Math.cos(a)];
  const speed = rpm / 425, phase = (t * 0.16 * speed) % 0.2;
  const ring = (r0, r1) => { const p = []; for (let i = -14; i <= 14; i++) p.push(at(i * 0.036, r0)); for (let i = 14; i >= -14; i--) p.push(at(i * 0.036, r1)); return path(p, true); };
  out.push(`<path class="metal" d="${ring(R - 90, R - 9)}"/>`);
  for (let a = -0.6 + phase; a < 0.6; a += 0.2) out.push(`<path class="metal lit" d="${path([at(a - 0.034, R - 9), at(a - 0.028, R), at(a - 0.014, R - 3), at(a, R), at(a + 0.014, R - 3), at(a + 0.028, R), at(a + 0.034, R - 9)], true)}"/>`);
  let bars = ""; for (let a = -0.46; a <= 0.47; a += 0.066) { const s = R + space(a); bars += path([at(a - 0.012, s), at(a + 0.012, s), at(a + 0.012, s + 12), at(a - 0.012, s + 12)], true); } out.push(`<path class="metal lit" d="${bars}"/>`);
  const crush = gap < COB, loose = gap > 1.55, keep = loose ? clamp((gap - 1.5) * 1.1, 0, 0.6) : 0, harm = clamp(0.05 + ((rpm - 300) / 300) * 0.25, 0.03, 0.4);
  // Three ears a cycle apart.
  for (let e = 0; e < 3; e++) {
    const u = ((t * 0.075 * Math.sqrt(speed)) + e / 3) % 1, a = mix(-0.5, 0.5, u), sp = space(a), left = Math.max(keep, 1 - clamp((u - 0.3) / 0.36)), husk = 1 - clamp((u - 0.04) / 0.26);
    const full = 30, r = Math.min(full, Math.max(sp / 2, (COB * U) / 2 * (crush ? 0.8 : 1))), cob = clamp(((COB * U) / 2) / r, 0.5, 1);
    const [x, y] = at(a, R + sp / 2);
    if (crush && u > 0.5) { let bits = ""; for (let i = 0; i < 9; i++) { const v = u - 0.5; bits += `<path class="cob" d="${path([0, 1, 2, 3].map((q) => { const b = q * 1.5 + i; return [x + (hash(i) - 0.5) * 60 + 6 * Math.cos(b), y + (hash(i + 4) > 0.5 ? v * 330 * hash(i + 2) : 0) + (hash(i + 7) - 0.5) * 18 + 5 * Math.sin(b)]; }), true)}"/>`; } out.push(bits); }
    else out.push(earEnd(x, y, r, { husk, left, spin: -t * 2.2 * speed + e, cob }));
    let ks = "", bad = "", hs = "";
    for (let i = 0; i < 64; i++) {
      const born = 0.3 + 0.36 * hash(i + e * 50), v = (u - born) * 13 / Math.sqrt(speed); if (v < 0 || hash(i + 77) < keep) continue;
      const b = mix(-0.5, 0.5, born), [x0, y0] = at(b, R + space(b) + 6), py = y0 + 40 * v + 46 * v * v, px = x0 + (hash(i + 9) - 0.3) * 26 * v; if (py > 330) continue;
      if (hash(i + 31) < harm) bad += `M${f1(px - 3)} ${f1(py - 3)}l3 6M${f1(px + 2)} ${f1(py - 3)}l3 5`; else ks += `M${f1(px)} ${f1(py)}h0`;
    }
    for (let i = 0; i < 5; i++) { const born = 0.05 + i * 0.05, v = (u - born) * 1.25, b = mix(-0.5, 0.5, born + v); if (v < 0 || b > 0.5) continue; const [hx, hy] = at(b, R + space(b) * (0.3 + 0.4 * hash(i + e))); hs += path([[hx - 13, hy + 3 * Math.sin(i + t * 3)], [hx, hy - 4], [hx + 13, hy + 2], [hx, hy + 1]], true); }
    out.push(`<path class="husk" d="${hs}"/><path class="loose" d="${ks}"/><path class="cracked" d="${bad}"/>`);
  }
  out.push(label(200, 58, "Rotor", "middle"), label(12, 290, "Concave"), label(388, 290, "Kernels fall through", "end"));
  svg.innerHTML = out.join("");
  const pct = Math.round(harm * 100), note = rpm >= 300 && rpm <= 600 ? `Roughly ${pct}% of kernels damaged, estimated from a study that tested 300 and 600 rpm..` : rpm < 300 ? "Slower than the study tested." : "Faster than the study tested.";
  if (crush) return ["Too tight", `The cob itself is about ${COB} inches across, so it is crushed. Bits of cob fall through with the grain.`, note];
  if (loose) return ["Too open", "The cob slips through without being squeezed, so kernels stay on it and leave with the trash.", note];
  if (rpm > 520) return ["Too fast", "The kernels come off, but the bars hit hard enough to crack many of them. The cracked ones are shown in red.", note];
  if (rpm < 280) return ["Slow", "Gentle on the grain. In tough or wet corn some kernels may not come off.", note];
  return ["Working", "The space ends just wider than the bare cob. Kernels are rubbed off and fall through while the cob rolls on.", note];
}

// 3. The sieves from the side, with air blowing up through them.
export function clean(svg, t, { rpm }) {
  const wind = (rpm - 700) / 900, out = [], low = rpm < 1000, high = rpm > 1350, sway = 4 * Math.sin(t * 9);
  let air = ""; for (let i = 0; i < 9; i++) { const x = 58 + i * 34, s = (t * (0.5 + wind) + i * 0.27) % 1, y = 262 - 170 * s; air += `M${f1(x + 60 * s * (0.4 + wind))} ${f1(y)}l${f1(10 * (0.4 + wind))} -26`; } out.push(`<path class="air" d="${air}"/>`);
  const deck = (y, n, dx) => { let d = ""; for (let i = 0; i < n; i++) { const x = 60 + dx + (i * 280) / n; d += `M${f1(x)} ${y}l13 -7`; } return `<path class="louvre" d="${d}"/>`; };
  out.push(deck(130, 12, sway), deck(196, 19, -sway));
  out.push(`<path class="metal" d="M40 262L352 244V252L40 270Z"/><circle class="metal" cx="34" cy="222" r="26"/>`);
  let bl = ""; for (let i = 0; i < 6; i++) { const a = t * (2 + 5 * wind) + (i / 6) * TAU; bl += `M${f1(34 + 5 * Math.cos(a))} ${f1(222 + 5 * Math.sin(a))}L${f1(34 + 21 * Math.cos(a + 0.3))} ${f1(222 + 21 * Math.sin(a + 0.3))}`; } out.push(`<path class="blade" d="${bl}"/>`);
  let ks = "", hs = "", trash = "";
  for (let i = 0; i < 70; i++) {
    const s = (t * 0.34 + hash(i)) % 1, x0 = 70 + 200 * hash(i + 200), gone = high && hash(i + 11) < (rpm - 1350) / 420;
    if (gone) { const x = x0 + 420 * s * s + 80 * s, y = 40 + 80 * s - 30 * Math.sin(Math.PI * s); if (x < 396) ks += `M${f1(x)} ${f1(y)}h0`; continue; }
    let x = x0, y; if (s < 0.25) y = mix(20, 124, (s / 0.25) ** 2); else if (s < 0.4) { x += 60 * (s - 0.25); y = 123 - 5 * Math.abs(Math.sin(s * 90)); } else if (s < 0.55) { x += 9; y = mix(124, 190, ((s - 0.4) / 0.15) ** 2); } else if (s < 0.62) { x += 9; y = 189; } else if (s < 0.76) { x += 9; y = mix(190, 262 - x / 17.3, ((s - 0.62) / 0.14) ** 2); } else { const f = (s - 0.76) / 0.24; x = mix(x + 9, 46, f); y = 260 - x / 17.3; }
    ks += `M${f1(x)} ${f1(y)}h0`;
  }
  for (let i = 0; i < 20; i++) {
    const s = (t * (0.22 + 0.2 * wind) + hash(i + 60)) % 1, x0 = 70 + 130 * hash(i + 90), sink = low && hash(i + 15) < (1000 - rpm) / 380;
    let x, y; if (sink) { x = x0 + 40 * s; y = mix(20, 250, s); } else { x = x0 + 360 * s * s + 30 * s; y = 30 + 74 * Math.sin(Math.min(1, s * 1.7) * 1.57) - 24 * s + 6 * Math.sin(s * 20 + i); }
    if (x > 392) continue; const a = s * 9 + i, c = 11 * Math.cos(a), d = 5 * Math.sin(a), q = path([[x - c, y - d], [x + d * 0.6, y - 3], [x + c, y + d], [x - d * 0.6, y + 3]], true); if (i % 4) hs += q; else trash += q;
  }
  out.push(`<path class="husk" d="${hs}"/><path class="cob" d="${trash}"/><path class="loose" d="${ks}"/>`, label(66, 300, "Clean grain to the elevator"), label(388, 24, "Out the back", "end"), label(12, 184, "Fan"));
  svg.innerHTML = out.join("");
  return low ? ["Too little air", "Husk and chaff are not lifted, so they sink through the sieves and end up in the grain tank."] : high ? ["Too much air", "The air is strong enough to carry kernels. Good grain blows out of the back with the husks."] : ["Working", "Kernels are heavy for their size and drop through. Husk is light and wide, so the air holds it up and carries it out."];
}
