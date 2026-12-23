import * as M from "./machine.js";
import * as model from "./model.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage");
stage.innerHTML = M.machine();
const parts = Object.fromEntries([...stage.querySelectorAll("[data-part]")].map((el) => [el.dataset.part, el]));
const readout = document.querySelector("[data-readout]");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// What the controls ask for, and where the machine is now.
const want = { vin: 2, gain: 3, link: 1 };
const now = { vin: 2, gain: 3, link: 1, vout: model.settled(2, 3, 1) };

const volts = (v) => `${v.toFixed(2)} V`;
const small = (v) => {
  const a = Math.abs(v);
  return a < 0.001 ? `${Math.round(v * 1e6)} µV` : a < 0.1 ? `${(v * 1e3).toFixed(1)} mV` : volts(v);
};
const say = (el, text) => { if (el.textContent !== text) el.textContent = text; };

function draw() {
  const { vin, gain, link, vout } = now;
  const far = link * vout, vneg = far * model.share(gain), error = vin - vneg;
  const clipped = vout >= model.RAIL && error > 0.002;
  parts.carriage.setAttribute("transform", M.lift(vout));
  parts.pin.innerHTML = M.drivePin(vout, link > 0.98 ? 1 : 0);
  parts.tip.innerHTML = M.driveTip(vout, link > 0.98 ? 1 : 0);
  parts.beam.innerHTML = M.beam(far);
  parts.tap.innerHTML = M.shoe(gain, vneg);
  parts.station.innerHTML = M.station(gain);
  parts.input.innerHTML = M.input(gain, vin);
  parts.lamp.innerHTML = M.lamp(clipped);
  parts.needle.innerHTML = M.needle(error);
  say(readout, `out ${volts(vout)} · gap ${small(error)}`);
  say($("c-vin"), volts(vin)); say($("c-vout"), volts(vout)); say($("c-vneg"), volts(vneg));
  say($("c-rf"), want.link ? `Rf ${model.rf(gain).toFixed(1)} kΩ` : "Rf cut"); say($("c-rg"), `Rg ${model.RG} kΩ`);
}

// One sentence on where the loop will end up. It changes with the controls, not every frame.
function explain() {
  const { vin, gain, link } = want, ideal = vin * gain;
  $("circuit").classList.toggle("open", !link);
  if (!link) return say($("state"), vin > 0.0001
    ? "Feedback cut. V− drops to 0 V, nothing the output does can close the gap, and the op-amp drives it to the 10 V rail."
    : "Feedback cut, with no input. There is no gap to amplify, so the output stays at 0 V. Raise the input a little.");
  if (ideal > model.RAIL + 0.001) return say($("state"),
    `The output would need ${ideal.toFixed(1)} V but the supply stops at 10 V. V− gets only to ${volts(10 / gain)}, so the gap stays open.`);
  say($("state"), `${volts(vin)} in × ${gain.toFixed(2)} = ${volts(ideal)} out. That puts V− at ${volts(vin)}, level with the input.`);
}

let frame = 0, last = 0, visible = true, touring = !calm.matches, clock = 0, beat = -1;
const tour = [ // seconds, then the change
  [2.5, { vin: 3 }], [3.5, { vin: 1 }], [3, { gain: 5 }], [4.5, { vin: 1.8 }], [4.5, { link: 0 }], [4, { link: 1 }], [4.5, { vin: 2, gain: 3 }],
];
function show() {
  $("vin").value = want.vin; $("gain").value = want.gain;
  say($("vin-out"), volts(want.vin)); say($("gain-out"), `× ${want.gain.toFixed(2)}`);
  $("cut").setAttribute("aria-pressed", String(!want.link));
  say($("cut"), want.link ? "Cut the feedback" : "Reconnect the feedback");
  explain();
}
function set(change, byHand = true) {
  if (byHand) touring = false;
  Object.assign(want, change);
  want.vin = clamp(want.vin, 0, model.VIN_MAX); want.gain = clamp(want.gain, model.GAIN_MIN, model.GAIN_MAX);
  show(); run();
}
function tick(time) {
  const dt = last ? Math.min((time - last) / 1000, 0.05) : 1 / 60;
  last = time;
  if (touring) {
    clock += dt;
    const next = (beat + 1) % tour.length;
    if (clock > tour[next][0]) { clock = 0; beat = next; set(tour[next][1], false); }
  }
  let moving = false;
  for (const [key, seconds] of [["vin", 0.07], ["gain", 0.16], ["link", 0.16]]) {
    now[key] = calm.matches ? want[key] : now[key] + (want[key] - now[key]) * (1 - Math.exp(-dt / seconds));
    if (Math.abs(want[key] - now[key]) < 5e-7) now[key] = want[key]; else moving = true;
  }
  const before = now.vout;
  now.vout = calm.matches ? model.settled(now.vin, now.gain, now.link) : model.step(now.vout, now.vin, now.gain, now.link, dt);
  if (Math.abs(now.vout - before) > 1e-8) moving = true;
  draw();
  frame = visible && (moving || touring) ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }

$("vin").addEventListener("input", (e) => set({ vin: +e.target.value }));
$("gain").addEventListener("input", (e) => set({ gain: +e.target.value }));
$("cut").addEventListener("click", () => set({ link: want.link ? 0 : 1 }));

// Drag the pointer block: up and down for the input, along the rails for the gain.
let grab = null;
stage.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("[data-part=input]")) return;
  e.preventDefault();
  grab = { x: e.clientX, y: e.clientY, vin: want.vin, tap: M.tapX(want.gain), axis: null };
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointermove", (e) => {
  if (!grab) return;
  const size = M.WIDTH / stage.querySelector("svg").getBoundingClientRect().width;
  const dx = (e.clientX - grab.x) * size, dy = (e.clientY - grab.y) * size;
  if (!grab.axis && Math.hypot(dx, dy) > 5) grab.axis = Math.abs(dx) > Math.abs(dy) ? "gain" : "vin";
  if (grab.axis === "vin") set({ vin: Math.round((grab.vin - dy / M.screenUnits.volt) * 20) / 20 });
  if (grab.axis === "gain") {
    const tap = clamp(grab.tap + dx / M.screenUnits.x[0], M.tapX(model.GAIN_MAX), M.tapX(model.GAIN_MIN));
    set({ gain: M.gainAt(tap) });
  }
});
for (const type of ["pointerup", "pointercancel"]) stage.addEventListener(type, () => { grab = null; });

for (const row of document.querySelectorAll("[data-lights]")) {
  const light = (on) => stage.querySelectorAll(`[data-part="${row.dataset.lights}"]`).forEach((el) => el.classList.toggle("picked", on));
  for (const type of ["pointerenter", "focus"]) row.addEventListener(type, () => light(true));
  for (const type of ["pointerleave", "blur"]) row.addEventListener(type, () => light(false));
}

// Theme: the reader's choice, else the host page's, else the system's.
const system = matchMedia("(prefers-color-scheme: light)"), root = document.documentElement;
let choice = "system";
try { choice = localStorage.getItem("theme") || "system"; } catch { /* storage may be blocked */ }
const paint = () => { document.body.dataset.theme = choice !== "system" ? choice : root.dataset.theme || (system.matches ? "light" : "dark"); };
$(`theme-${choice}`).checked = true;
for (const radio of document.querySelectorAll("[name=theme]")) radio.addEventListener("change", () => {
  choice = radio.value;
  try { localStorage.setItem("theme", choice); } catch { /* storage may be blocked */ }
  paint();
});
system.addEventListener("change", paint);
new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
paint();

const watcher = new IntersectionObserver((list) => { visible = list[list.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "100px" });
watcher.observe(stage);
show(); draw(); run();
