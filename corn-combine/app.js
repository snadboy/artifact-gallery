import * as M from "./model.js";
import { mount, focus, project, NAMES } from "./machine.js";
import { earSvg } from "./ear.js";
import * as sections from "./sections.js";
import { fitProjection } from "./iso-kit.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const stage = $("stage"), scene = mount(stage), svg = scene.svg;

const STORY = {
  field: ["Into the row", "Pointed snouts slide between the rows and steer each line of stalks into a narrow slot. By harvest the plants are dead and dry, and each usually carries one ear at about waist height, still wrapped in its husk."],
  pull: ["The stalk is pulled down", "Under the slot, two ribbed rolls spin toward each other. They grip the stalk and pull it straight down toward the ground. The stalk is not cut and lifted into the machine: it stays rooted and is dragged down through the slot while the combine drives over it."],
  snap: ["The ear snaps off", "Two steel deck plates sit just above the rolls, a little over an inch apart. The stalk fits between them. The ear does not. Its butt hits the plates, the rolls keep pulling, and the ear breaks off. A little husk tears away here, but most stays on."],
  gather: ["Chains and an auger collect it", "Gathering chains with metal lugs sweep the ear up the plates. It drops into a trough, where a large screw called the cross auger pushes ears from both sides to the middle of the head. The stalk has been left behind, crushed, on the ground."],
  feeder: ["Up the feeder house", "A chain with steel slats drags the ears up a ramp under the cab and feeds them to the rotor. From here on, the machine handles whole ears, in their husks, with only a few scraps of stalk and leaf."],
  husk: ["The husk tears off", "The rotor spins at about 425 turns a minute. Raised rasp bars catch the ears and roll them hard against a curved grate, the concave, and against each other. The husk is dry and loose, so it goes first. There is no separate husking step."],
  shell: ["The kernels come off the cob", "With the husk gone, the same rubbing works on the kernels. The space under the rotor is only slightly wider than a bare cob, so kernels are pressed and rolled until they pop out of their sockets. They fall through the concave. The cob is too big to follow."],
  clean: ["Shaking and blowing clean", "Kernels land on two shaking sieves with a fan blowing up through them. Kernels are heavy and drop through the openings. Light bits of husk float on the air and are carried out of the back."],
  out: ["Cobs and husks go out the back", "The cob, ideally in just two or three pieces, rides the rotor to its end with most of the husk. An open grate gives the last loose kernels a way out. Then everything else drops back onto the field."],
  tank: ["Grain into the tank", "Clean kernels slide down to an auger that feeds the elevator. Its paddles lift them to the tank on top. From stalk to tank takes about ten seconds, and it happens for every plant in every row at once: roughly 12 plants a second in each row at 4 mph."],
};

$("steps").innerHTML = M.STEPS.map((s, i) => `<li><button type="button" id="step-${i}" data-step="${i}">${STORY[s.id][0]}</button></li>`).join("");

let p = 0, playing = !calm.matches, shown = -1, last = 0, frame = 0, seen = true, seenTry = false, view = null, clock = 1.4, painted = 0, box = { width: 1, height: 1 };

// Close-up of the followed ear, in its own small camera.
const CP = fitProjection([[-5.6, -2.4, -1.6], [5.6, 2.4, 2.4], [-5.6, 2, 0], [5.6, -2, 2]], 280, 150, { pad: 6, azimuth: 100, elevation: 24 });
$("closeup").innerHTML = `<svg class="iso-svg" viewBox="0 0 280 150" role="img" aria-label="Close-up of the followed ear"></svg>`;
const close = $("closeup").firstElementChild;
function paintClose(t) {
  const e = M.ear(t, 0), husk = 1 - e.husk, kern = 1 - e.shed;
  close.innerHTML = earSvg({ ...e, at: [0, 0, 0], axis: [1, 0.12, 0.05] }, CP, { fine: 1, cls: "me big" });
  $("husk-m").value = husk; $("kern-m").value = kern;
  $("husk-v").textContent = `${Math.round(husk * 100)}%`; $("kern-v").textContent = `${Math.round(kern * 100)}%`;
}

function names(id, t) {
  const [vx, vy, vw] = view, k = box.width / vw, small = box.width < 600, out = [], used = [];
  for (const [name, at, dx, dy, on] of NAMES[id]) {
    const e = M.ear(t, 0), text = on === "ear" && e.where === "rotor" && Math.cos(e.angle) < -0.1 && Math.sin(e.angle) < 0.85 ? "This ear, behind the rotor" : name, w = on === "ear" ? e.at : at, q = project(w), x = (q[0] - vx) * k, y = (q[1] - vy) * k;
    if (x < 4 || x > box.width - 4 || y < 4 || y > box.height - 4) continue;
    const f = small ? 0.6 : 1, wide = text.length * 7.6 + 14; let tx = x + dx * f, ty = M.clamp(y + dy * f, 24, box.height - 40);
    const left = M.clamp(tx - wide / 2, 6, box.width - wide - 6); tx = left + wide / 2;
    while (used.some(([a, b, c]) => Math.abs(b - ty) < 28 && a < left + wide && left < a + c)) ty += 28;
    used.push([left, ty, wide]);
    const edge = ty > y ? ty - 13 : ty + 13;
    out.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${M.clamp(x, left + 8, left + wide - 8).toFixed(1)} ${edge.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/><rect x="${left.toFixed(1)}" y="${(ty - 13).toFixed(1)}" width="${wide}" height="26"/><text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${text}</text>`);
  }
  $("names").innerHTML = out.join("");
}

function show(i) {
  shown = i; stage.dataset.step = M.STEPS[i].id; const [title, text] = STORY[M.STEPS[i].id];
  $("title").textContent = title; $("text").textContent = text;
  document.querySelectorAll("#steps button").forEach((b, j) => { if (j === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
  const list = $("steps"), b = $(`step-${i}`);
  if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - list.offsetLeft - 40, behavior: calm.matches ? "auto" : "smooth" });
}
function paint(dt) {
  const i = M.stepAt(p), s = M.STEPS[i], t = M.timeAt(p);
  if (i !== shown) show(i);
  const id = $("follow").checked ? s.id : "all", goal = focus(id, box.width / Math.max(1, box.height)), blend = !view || calm.matches ? 1 : 1 - Math.exp(-dt / 0.4);
  view = goal.map((v, j) => (view ? view[j] + (v - view[j]) * blend : v));
  scene.draw(p, t);
  svg.setAttribute("viewBox", view.map((v) => v.toFixed(2)).join(" "));
  names(id, t); paintClose(t);
  const slow = s.slow < 10 ? s.slow.toFixed(1).replace(".0", "") : Math.round(s.slow);
  $("clock").textContent = `${t < 0 ? "Reaching the head" : `${t.toFixed(2)} s after reaching the head`} · slowed ${slow}×`;
  if (document.activeElement !== $("scrub") || playing) $("scrub").value = Math.round((p / M.TOTAL) * 1000);
  $("scrub").setAttribute("aria-valuetext", STORY[s.id][0]);
  const label = p >= M.TOTAL ? "Play again" : playing ? "Pause" : "Play"; if ($("play").textContent !== label) $("play").textContent = label;
  return goal.some((v, j) => Math.abs(v - view[j]) > 0.3);
}

// The three sections run on their own clock, so a slider always has something moving to act on.
const num = (id) => +$(id).value, said = {};
function tell(id, [head, body, extra]) { const s = head + body + (extra || ""); if (said[id] === s) return; said[id] = s; $(id).replaceChildren(Object.assign(document.createElement("strong"), { textContent: `${head}. ` }), body, ...(extra ? [Object.assign(document.createElement("small"), { textContent: extra })] : [])); $(id).dataset.ok = head === "Working" ? "yes" : "no"; }
function paintTry() {
  $("deck-v").textContent = `${num("deck").toFixed(2)} in`; $("conc-v").textContent = `${num("conc").toFixed(2)} in`; $("rotor-v").textContent = `${num("rotor")} rpm`; $("fan-v").textContent = `${num("fan")} rpm`;
  tell("deck-t", sections.snap($("s-snap"), clock, { gap: num("deck") }));
  tell("conc-t", sections.thresh($("s-thresh"), clock, { gap: num("conc"), rpm: num("rotor") }));
  tell("fan-t", sections.clean($("s-clean"), clock, { rpm: num("fan") }));
}

function tick(now) {
  frame = 0;
  // About 30 pictures a second is smooth enough here and easy on a phone.
  if (last && now - last < 30) { frame = requestAnimationFrame(tick); return; }
  const dt = last ? Math.min((now - last) / 1000, 0.08) : 0; last = now;
  let more = false;
  if (seen) {
    if (playing) { p += dt; if (p >= M.TOTAL) { p = M.TOTAL; playing = false; } }
    more = paint(dt) || playing;
  }
  if (seenTry) { if (!calm.matches) { clock += dt; more = true; } paintTry(); }
  if (more) frame = requestAnimationFrame(tick); else last = 0;
}
const kick = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };

function jump(i) {
  const s = M.STEPS[M.clamp(i, 0, M.STEPS.length - 1)];
  p = calm.matches ? s.p0 + s.secs * 0.6 : s.p0 + 0.001; if (!calm.matches) playing = true; kick();
}
$("play").addEventListener("click", () => { if (p >= M.TOTAL) { p = 0; playing = true; } else playing = !playing; kick(); });
$("next").addEventListener("click", () => jump(M.stepAt(p) + 1));
$("prev").addEventListener("click", () => { const i = M.stepAt(p); jump(!calm.matches && p - M.STEPS[i].p0 > 1.2 ? i : i - 1); });
$("steps").addEventListener("click", (e) => { const b = e.target.closest("[data-step]"); if (b) jump(+b.dataset.step); });
$("scrub").addEventListener("input", (e) => { playing = false; p = (e.target.value / 1000) * M.TOTAL; kick(); });
$("follow").addEventListener("change", kick);
for (const id of ["deck", "conc", "rotor", "fan"]) $(id).addEventListener("input", () => { paintTry(); kick(); });

// Theme: the reader's choice, else the host page's, else the system's.
const system = matchMedia("(prefers-color-scheme: light)"), root = document.documentElement;
let choice = "system";
try { choice = localStorage.getItem("theme") || "system"; } catch { /* storage may be blocked */ }
if (!$(`theme-${choice}`)) choice = "system";
const theme = () => { document.body.dataset.theme = choice !== "system" ? choice : root.dataset.theme || (system.matches ? "light" : "dark"); };
$(`theme-${choice}`).checked = true;
for (const radio of document.querySelectorAll("[name=theme]")) radio.addEventListener("change", () => { choice = radio.value; try { localStorage.setItem("theme", choice); } catch { /* storage may be blocked */ } theme(); });
system.addEventListener("change", theme);
new MutationObserver(theme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
theme();

new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) kick(); }, { rootMargin: "0px 0px 300px 0px" }).observe($("plate"));
new IntersectionObserver((l) => { seenTry = l[l.length - 1].isIntersecting; if (seenTry) kick(); }).observe(document.querySelector(".cards"));
new ResizeObserver(() => { box = stage.getBoundingClientRect(); view = null; kick(); }).observe(stage);
box = stage.getBoundingClientRect(); paintTry(); paint(0); kick();
