import { build, CALLER } from "./model.js";
import { mount, focus } from "./exchange.js";
import * as circuit from "./circuit.js";
import * as sound from "./sound.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width: 640px)");
const stage = $("stage"), scene = mount(stage), svg = stage.querySelector("svg");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const cnt = (d) => +d || 10;

// title, words, what is heard, camera, traces [label, reader], note under the traces
const loop = ["Loop current", (s) => s.loop];
const STORY = {
  idle: () => ["On hook", `Telephone ${CALLER} is hung up. The exchange keeps 48 volts waiting on its line, but the hook switch holds the loop open, so no current flows and nothing moves.`, "Nothing yet.", "phone", [loop, ["Line relay L", (s) => s.L]]],
  offhook: () => ["Off hook", `Lifting the handset closes the loop. Current flows out through the telephone and back, and pulls in line relay L, which belongs to this line alone. L asks the exchange for a line finder and marks where the line sits on its bank.`, "A click, then silence.", "phone", [["Hook switch closed", (s) => (s.loop ? 1 : 0)], loop, ["Line relay L", (s) => s.L]]],
  findup: () => ["Line finder climbs", `A free line finder starts. Its lifting magnet raises the shaft by itself, testing each level. Line ${CALLER} has marked level ${CALLER[1]}, so relay E stops the climb there. No digit has been dialed: the switch is looking for the caller.`, "Silence. This takes well under a second.", "F", [["Start relay A", (s) => s.F.A], ["Lifting magnet", (s) => s.F.v], ["Level found, E", (s) => s.F.E]]],
  findacross: () => ["Line finder turns", `Now the shaft turns, wiping along level ${CALLER[1]} until its wiper touches contact ${CALLER[2]}, the calling line. Relay F joins the line through to a selector wired permanently to this finder. Cut-off relay CO disconnects relay L, because its job is done.`, "Silence.", "F", [["Turning magnet", (s) => s.F.m], ["Line found, F", (s) => s.F.F], ["Cut-off CO", (s) => s.CO], ["Line relay L", (s) => s.L]]],
  dialtone: () => ["Dial tone", `The caller’s loop now runs through the selector’s relay A, which pulls in relay B. The selector is ready and sends dial tone. Dial tone means “a selector is listening”, so in a busy hour you might wait for it.`, "Dial tone.", "S", [loop, ["Selector relay A", (s) => s.S.A], ["Selector relay B", (s) => s.S.B], ["Dial tone", (s) => (s.tone === "dial" ? 1 : 0)]]],
  dial1: (c) => [`Dial ${c.number[0]}: selector climbs`, `As the dial runs back it opens the loop ${plural(cnt(c.number[0]), "time")}. Relay A drops at each break and the lifting magnet raises the shaft one level. Relay B lets go too slowly to notice. When the pulses stop, relay C releases: the digit is over, at level ${c.number[0]}.`, "Dial tone stops at the first pulse. Then clicks.", "S", [["Loop, relay A", (s) => s.S.A], ["Hold relay B", (s) => s.S.B], ["Lifting magnet", (s) => s.S.v], ["Digit relay C", (s) => s.S.C]], "Relay C outlasts the last pulse by about 0.2 seconds. That is how the switch knows the digit has ended."],
  hunt: (c) => c.blocked
    ? ["No free trunk", `The selector turns by itself, testing the sleeve wire of each trunk on level ${c.number[0]}. All ten are grounded, meaning busy. The shaft runs on to an eleventh position, where a cam switch stops it and returns a busy signal. The other digits have nowhere to go.`, "Reorder tone, a fast busy signal.", "S", [["Turning magnet", (s) => s.S.m], ["Sleeve shows busy", (s) => s.probe], ["Busy signal", (s) => (s.tone === "reorder" ? 1 : 0)]]]
    : ["Selector hunts for a trunk", `Level ${c.number[0]} holds ten trunks, all leading to connectors for ${c.number[0]}00 to ${c.number[0]}99. The selector turns by itself and tests each one’s sleeve wire. ${c.free > 1 ? `The first ${c.free > 2 ? `${c.free - 1} are` : "one is"} busy, so it takes trunk ${c.free}.` : "The first is free, so it stops at once."} Relay F joins the call to a connector, and relays A and B let go.`, "Silence. It has to finish before the next digit arrives.", "S", [["Turning magnet", (s) => s.S.m], ["Cut-through F", (s) => s.S.F], ["Selector relay A", (s) => s.S.A], ["Connector relay A", (s) => s.C.A]], "The connector now holds the line and grounds the sleeve, which keeps the finder and selector in place."],
  dial2: (c) => [`Dial ${c.number[1]}: connector climbs`, `The caller’s loop now reaches the connector, so the second digit moves a different switch. ${plural(cnt(c.number[1]), "pulse")} ${cnt(c.number[1]) === 1 ? "raises" : "raise"} its shaft to level ${c.number[1]}, which holds lines ${c.number[0]}${c.number[1]}0 to ${c.number[0]}${c.number[1]}9.`, "Clicks.", "C", [["Loop, relay A", (s) => s.C.A], ["Hold relay B", (s) => s.C.B], ["Lifting magnet", (s) => s.C.v], ["Digit relay C", (s) => s.C.C]], "When C releases, it hands the next pulses to the turning magnet."],
  dial3: (c) => [`Dial ${c.number[2]}: connector turns`, `The connector does not hunt. The third digit turns the shaft directly, one contact per pulse, and leaves the wiper on contact ${c.number[2]}. That contact is line ${c.number}.`, "Clicks, then a brief silence.", "C", [["Loop, relay A", (s) => s.C.A], ["Hold relay B", (s) => s.C.B], ["Turning magnet", (s) => s.C.m], ["Digit relay E", (s) => s.C.E]], "Relay E times the end of this digit, as C did for the last one."],
  test: (c) => c.busy
    ? ["Busy test: line in use", `The moment the wiper lands, relay E is still joining the sleeve wiper to busy relay G. Line ${c.number} is in use${c.own ? ", because it is the caller’s own line" : ""}, so its sleeve is grounded. That ground pulls in G, and G locks. When E lets go, connect relay K has ground on both sides and cannot operate.`, "Silence.", "C", [["Digit relay E", (s) => s.C.E], ["Busy relay G", (s) => s.C.G], ["Connect relay K", (s) => s.C.K]], "The test takes only as long as relay E holds, about 0.2 seconds."]
    : ["Busy test: line free", `The moment the wiper lands, relay E is still joining the sleeve wiper to busy relay G. There is no ground on line ${c.number}, so G stays still. Then E lets go and the wiper meets connect relay K, which pulls in along with the line’s cut-off relay CO. K grounds the sleeve, so the next caller finds this line busy.`, "Silence.", "C", [["Digit relay E", (s) => s.C.E], ["Busy relay G", (s) => s.C.G], ["Connect relay K", (s) => s.C.K], ["Called line’s CO", (s) => s.CO2]], "CO disconnects the line’s own relay L, so answering will not look like a new call."],
  busy: () => ["Busy tone", `Locked in, relay G connects busy tone to the caller. K never closed, so the people already talking hear nothing. All three switches stay tied up until this caller hangs up.`, "Busy tone.", "C", [["Busy relay G", (s) => s.C.G], ["Connect relay K", (s) => s.C.K], ["Busy tone", (s) => (s.tone === "busy" ? 1 : 0)]]],
  inject: (c) => ["Ringing current injected", `Relay K’s contacts join line ${c.number} to the ringing generator, through the winding of ring-trip relay F. About 75 to 90 volts, alternating 20 times a second, now rides on the exchange’s 48 volt battery. The current passes through the capacitor in the telephone and swings the clapper once each way per cycle.`, "The first ring, leaked back through a small capacitor.", "bell", [["Current in the called line", (s) => s.wave * 0.62 * s.ac + s.dc * 0.36, "wave"], ["Ringing connected", (s) => s.ac], ["Ring-trip F", (s) => s.C.F]], "The current swings evenly about zero. F responds only to direct current, so it does not move."],
  ring: (c) => [`${c.number} rings`, `A cam on the generator sets the rhythm: two seconds on, four off. The battery voltage stays on the line in the silences too, so the exchange can notice an answer at any moment.`, "Ringing, in step with the bell.", "bell", [["Current in the called line", (s) => s.wave * 0.62 * s.ac + s.dc * 0.36, "wave"], ["Ringing connected", (s) => s.ac]], "This step runs at its true speed."],
  trip: (c) => ["Answer detected", `Lifting the handset closes the hook switch, which bypasses the capacitor. Direct current flows for the first time, through the telephone and through relay F’s winding. ${c.answer === "ring" ? "The ringing current now swings about a raised level instead of zero." : "The line was silent, but the battery was still on it, so this works just as well."} That steady part is what F was waiting for.`, c.answer === "ring" ? "The ring, about to be cut short." : "Silence.", "bell", [["Current in the called line", (s) => s.wave * 0.62 * s.ac + s.dc * 0.36, "wave"], ["Direct current", (s) => s.dc > 0.5], ["Ring-trip F", (s) => s.C.F]], "The step up in the first trace is the answer."],
  stop: () => ["Ringing stopped", `Relay F pulls in and its contacts lift both wires off the generator, so nobody gets ringing in the ear. The same contacts put the line on talking battery through relay D. D pulls in and reverses the polarity toward the caller, a signal that the call was answered.`, "The ringing stops.", "bell", [["Current in the called line", (s) => s.wave * 0.62 * s.ac + s.dc * 0.36, "wave"], ["Ring-trip F", (s) => s.C.F], ["Ringing connected", (s) => s.ac], ["Answer relay D", (s) => s.C.D]], "F stays in for the rest of the call, so ringing cannot start again."],
  talk: () => ["Talking", `Each telephone draws its current from the connector, and two capacitors pass the voices between them. The path runs through all three switches and will hold until the caller hangs up.`, "A voice.", "all", [loop, ["Answer relay D", (s) => s.C.D], ["Talking path", (s) => s.talk]]],
  release: (c) => ["Hang up", `The loop opens and stays open. Relay A drops, and this time relay B has time to follow. ${c.blocked ? "The selector takes ground off the sleeve, freeing itself and the finder." : "The connector takes ground off the sleeve, freeing the selector and finder too."} Each shaft springs back round, then falls to the bottom, ready for another call.`, "A run of clunks in the exchange.", "all", [loop, [c.blocked ? "Selector relay B" : "Connector relay B", (s) => (c.blocked ? s.S.B : s.C.B)], ["Free magnets", (s) => s.F.x]]],
};

let call, stories = [], time = 0, playing = !calm.matches, shown = -1, last = 0, frame = 0, visible = true, before = null, view = null;
circuit.draw();
const settings = () => {
  const c = $("condition").value;
  return { number: $("number").value, line: c === "busy" ? "busy" : "idle", trunks: c === "trunks" ? "all" : "some", answer: $("answer").value, pace: $("pace").value };
};
function load(at = 0) {
  call = build(settings());
  stories = call.stages.map((g) => STORY[g.id](call));
  $("steps").innerHTML = stories.map(([title], i) => `<li><button type="button" id="step-${i}" data-step="${i}">${title}</button></li>`).join("");
  shown = -1; before = null; time = Math.min(at, call.total); kick();
}

// The traces are sampled from the same model that moves the parts.
function traces(i) {
  const g = call.stages[i], [, , , , rows, note] = stories[i], n = 600, fine = 2400;
  const states = Array.from({ length: n + 1 }, (_, j) => call.inStage(i, (g.length * j) / n));
  $("traces").innerHTML = rows.map(([label, read, kind]) => {
    if (kind) {
      let w = "";
      for (let j = 0; j <= fine; j++) w += `${j ? "L" : "M"}${j / 4} ${(38 - 34 * read(call.inStage(i, (g.length * j) / fine))).toFixed(1)}`;
      return `<b>${label}</b><svg class="tall" viewBox="0 0 ${n} 64" preserveAspectRatio="none"><path class="zero" d="M0 38H${n}"/><path class="analog" d="${w}"/><path class="cursor" d="M0 -3V67"/></svg>`;
    }
    let d = "", prev = null;
    states.forEach((s, j) => { const v = read(s) ? 1 : 0; if (v !== prev) { d += prev === null ? `M0 ${v ? 3 : 21}` : `H${j}V${v ? 3 : 21}`; prev = v; } });
    d += `H${n}`;
    return `<b>${label}</b><svg viewBox="0 0 ${n} 24" preserveAspectRatio="none"><path class="area" d="${d}V21H0Z"/><path d="${d}"/><path class="cursor" d="M0 -3V27"/></svg>`;
  }).join("");
  $("trace-note").textContent = note || "";
}

// Flat dial beside the text: the same dial, face on.
const spot = (n, turn = 0) => { const a = ((-30 - (n - 1) * 28 + turn * 28) * Math.PI) / 180; return [78 * Math.cos(a), 78 * Math.sin(a)]; };
{
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const [sx, sy] = [Math.cos((26 * Math.PI) / 180), Math.sin((26 * Math.PI) / 180)];
  const at = (n, r, cls = "", extra = "") => { const [x, y] = spot(n); return `<circle class="${cls}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" ${extra}/>`; };
  $("dial").innerHTML = `<circle class="plate" r="106"/><g class="wheel" id="wheel"><circle class="disc" r="99"/>${digits.map((n) => at(n, 16)).join("")}<circle r="42"/></g>` +
    digits.map((n) => { const [x, y] = spot(n); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${n % 10}</text>`; }).join("") + `<text class="hub" id="hub"></text>` +
    `<path class="finger" d="M${(sx * 104).toFixed(1)} ${(sy * 104).toFixed(1)}L${(sx * 66).toFixed(1)} ${(sy * 66).toFixed(1)}"/>` +
    digits.map((n) => at(n, 17, "hit", `tabindex="0" role="button" aria-label="Dial ${n % 10}" data-digit="${n % 10}"`)).join("");
}
let typed = "";
function dialDigit(d) {
  typed = typed.length >= 3 ? d : typed + d;
  $("hub").textContent = typed.padEnd(3, "·");
  if (typed.length === 3) { $("number").value = typed; typed = ""; playing = true; load(); }
}

function showStage(i) {
  shown = i;
  const [title, text, hear] = stories[i];
  $("title").textContent = title; $("text").textContent = text; $("hear").textContent = `The caller hears: ${hear[0].toLowerCase()}${hear.slice(1)}`;
  document.querySelectorAll("#steps button").forEach((b, j) => { if (j === i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
  const list = $("steps"), b = $(`step-${i}`);
  if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - list.offsetLeft - 40, behavior: calm.matches ? "auto" : "smooth" });
  traces(i);
  const id = call.stages[i].id;
  circuit.describe(id, call);
  document.querySelectorAll("#jumps button").forEach((b) => { if (b.dataset.id === id && (b.dataset.line === "busy") === call.busy) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
}
function paintAll(dt) {
  const s = call.at(time), g = call.stages[s.stage];
  if (s.stage !== shown) showStage(s.stage);
  scene.draw(s, call, time); circuit.update(s, call, g.id, playing ? dt : 0);
  const x = Math.min(1, Math.max(0, (time - g.t0) / (g.length * g.k))) * 600;
  document.querySelectorAll("#traces .cursor").forEach((c) => c.setAttribute("d", `M${x.toFixed(1)} -3V${c.ownerSVGElement.viewBox.baseVal.height + 3}`));
  $("wheel").setAttribute("transform", `rotate(${(s.dial * 28).toFixed(1)})`);
  if (!typed) $("hub").textContent = call.number;
  if (document.activeElement !== $("scrub") || playing) $("scrub").value = Math.round((time / call.total) * 1000);
  $("scrub").setAttribute("aria-valuetext", stories[s.stage][0]);
  const name = time >= call.total ? "Play again" : playing ? "Pause" : "Play";
  if ($("play").textContent !== name) $("play").textContent = name;
  // Camera.
  const box = stage.getBoundingClientRect(), goal = focus($("follow").checked ? stories[s.stage][3] : "all", box.width / Math.max(1, box.height));
  const blend = !view || calm.matches ? 1 : 1 - Math.exp(-dt / 0.35);
  view = goal.map((v, j) => (view ? view[j] + (v - view[j]) * blend : v));
  svg.setAttribute("viewBox", view.map((v) => v.toFixed(2)).join(" "));
  // Sound.
  if ($("sound").checked) {
    const running = playing && visible && time < call.total;
    sound.setTone(running ? s.tone : ""); sound.bell(running && s.ring === 1);
    if (before && running) {
      for (const key of ["F", "S", "C"]) for (const name of Object.keys(s[key])) if (s[key][name] !== before[key][name] && /^[A-Zvmx]$/.test(name)) sound.click("vm".includes(name) ? 1 : 0.35);
      if (s.L !== before.L || s.CO !== before.CO) sound.click(0.4);
    }
  }
  before = s;
  return goal.some((v, j) => Math.abs(v - view[j]) > 0.3);
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
  last = now;
  if (playing) { time += dt; if (time >= call.total) { time = call.total; playing = false; } }
  const moving = paintAll(dt);
  frame = visible && (playing || moving) ? requestAnimationFrame(tick) : 0;
}
function kick() { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } }

function jump(i) {
  const g = call.stages[Math.max(0, Math.min(call.stages.length - 1, i))];
  time = calm.matches ? g.t1 - 0.01 : g.t0 + 0.001; before = null;
  if (!calm.matches) playing = true;
  kick();
}
$("play").addEventListener("click", () => { if (time >= call.total) { time = 0; playing = true; } else playing = !playing; kick(); });
$("next").addEventListener("click", () => jump(call.stageAt(time) + 1));
$("prev").addEventListener("click", () => { const i = call.stageAt(time); jump(!calm.matches && time - call.stages[i].t0 > 1.2 ? i : i - 1); });
$("steps").addEventListener("click", (e) => { const b = e.target.closest("[data-step]"); if (b) jump(+b.dataset.step); });
const JUMPS = [["test", "Busy test: free", "idle"], ["inject", "Ringing injected", "idle"], ["trip", "Answer detected", "idle"], ["stop", "Ringing stopped", "idle"], ["test", "Busy test: in use", "busy"], ["busy", "Busy tone", "busy"]];
$("jumps").innerHTML = JUMPS.map(([id, label, line]) => `<button type="button" data-id="${id}" data-line="${line}">${label}</button>`).join("");
$("jumps").addEventListener("click", (e) => {
  const b = e.target.closest("[data-id]");
  if (!b) return;
  if ($("number").value === CALLER && b.dataset.line === "idle") $("number").value = "438";
  if ($("condition").value !== b.dataset.line) $("condition").value = b.dataset.line;
  load(); jump(call.stages.findIndex((g) => g.id === b.dataset.id));
});
$("scrub").addEventListener("input", (e) => { playing = false; time = (e.target.value / 1000) * call.total; before = null; kick(); });
$("number").addEventListener("input", (e) => { e.target.value = e.target.value.replace(/\D/g, ""); if (e.target.value.length === 3) load(); });
$("number").addEventListener("blur", (e) => { if (e.target.value.length !== 3) e.target.value = call.number; });
$("condition").addEventListener("change", () => load());
$("answer").addEventListener("change", () => load());
$("pace").addEventListener("change", () => { const i = call.stageAt(time); load(); time = call.stages[i].t0; });
$("follow").addEventListener("change", kick);
$("sound").addEventListener("change", (e) => { sound.enable(e.target.checked); if (!e.target.checked) { sound.setTone(""); sound.bell(false); } kick(); });
$("dial").addEventListener("click", (e) => { const h = e.target.closest("[data-digit]"); if (h) dialDigit(h.dataset.digit); });
$("dial").addEventListener("keydown", (e) => { const h = e.target.closest("[data-digit]"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); dialDigit(h.dataset.digit); } });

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

new IntersectionObserver((list) => {
  visible = list[list.length - 1].isIntersecting;
  if (visible) kick(); else { sound.setTone(""); sound.bell(false); }
}, { rootMargin: "300px 0px 900px 0px" }).observe(stage);
new ResizeObserver(kick).observe(stage);
$("follow").checked = narrow.matches;
load();
