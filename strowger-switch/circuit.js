// The connector's two deciding circuits, drawn flat and driven by the same state as the machine.
const $ = (id) => document.getElementById(id);
const coil = (x, y, name, id) => `<g id="${id}"><rect class="box" x="${x - 23}" y="${y - 14}" width="46" height="28"/><text class="in" x="${x}" y="${y}">${name}</text></g>`;
const ground = (x, y) => `<path class="part" d="M${x} ${y}v9M${x - 13} ${y + 9}h26M${x - 8} ${y + 14}h16M${x - 3} ${y + 19}h6"/>`;
const battery = (x, y) => `<path class="part" d="M${x} ${y - 13}v26M${x + 6} ${y - 7}v14"/>`;
const dot = (...pts) => pts.map(([x, y]) => `<circle class="node" cx="${x}" cy="${y}" r="3.4"/>`).join("");
const wire = (d) => `<path class="wire" d="${d}"/>`;
const text = (x, y, words, cls = "") => `<text x="${x}" y="${y}" class="${cls}">${words}</text>`;
const flow = (id, cls, d) => `<path class="flow ${cls}" id="${id}" d="${d}"/>`;

export function draw() {
  // Left: called line's sleeve, the wiper, relay E's change-over contact, then G to battery or K to ground.
  $("sleeve").innerHTML =
    `<g id="far-busy">${wire("M50 135V178")}${ground(50, 178)}${text(74, 196, "In use: ground")}</g>` +
    `<g id="far-free">${wire("M50 135V92M50 64V40")}<path class="part" d="M37 40h26M43 34h14"/>${text(74, 42, "−48 V")}</g>` +
    text(22, 240, "Called line’s") + text(22, 257, "sleeve contact") +
    wire("M50 135H190M228 75H262M308 75H352M228 195H262M308 195H352V200") + battery(352, 75) + ground(352, 200) +
    text(366, 80, "−48") + text(285, 50, "Busy relay", "mid") + text(285, 226, "Connect relay", "mid") + text(120, 124, "wiper", "mid") + text(180, 164, "Relay E", "end") +
    dot([50, 135], [190, 135], [228, 75], [228, 195]) + `<path class="blade" id="c-e" d=""/>` +
    flow("f-busy", "gr", "M50 190V135H190L228 75H352") + flow("f-free", "dc", "M352 200V195H228L190 135H50V40") +
    `<g id="near-co">${coil(50, 78, "CO", "c-co")}</g>` + coil(285, 75, "G", "c-g") + coil(285, 195, "K", "c-k");
  // Right: generator or talking battery, change-over F, contact K, the line, and the telephone.
  $("pair").innerHTML =
    wire("M60 105H103M149 105H232M60 235H232M268 105H318M268 235H318M360 105H560M360 235H560M60 105V143M60 197V235") +
    `<circle class="box" cx="60" cy="170" r="27"/><path class="part" d="M43 170c6-17 11-17 17 0s11 17 17 0"/>` + ground(60, 235) + text(96, 172, "20 cycles a second") + text(96, 190, "on −48 V battery") + text(14, 82, "Ringing generator") +
    text(126, 136, "Ring trip", "mid") +
    wire("M150 40H173M219 40H232M150 300H173M219 300H232M150 40V48") + ground(150, 48) + battery(144, 300) + text(88, 305, "−48 V") + text(252, 30, "Talking battery") +
    dot([232, 105], [232, 40], [232, 235], [232, 300], [268, 105], [268, 235], [318, 105], [360, 105], [318, 235], [360, 235]) +
    `<path class="blade" id="c-f1"/><path class="blade" id="c-f2"/><path class="blade" id="c-k1"/><path class="blade" id="c-k2"/>` +
    text(250, 212, "Relay F", "mid") + text(339, 212, "Relay K", "mid") + text(395, 94, "ring wire") + text(395, 256, "tip wire") +
    wire("M480 105V132M480 142V160M480 200V235M560 105V135M560 172V190M560 214V235") +
    `<path class="part" d="M466 132h28M466 142h28"/><path class="part" id="c-bell" d="M464 188a16 16 0 0 1 32 0zM480 160v12M480 188v12"/><path class="part" d="M552 190h16v24h-16z"/>` +
    text(452, 142, "capacitor", "end") + text(452, 188, "bell", "end") + dot([480, 105], [480, 235], [560, 135], [560, 172]) + `<path class="blade" id="c-hook"/>` + text(520, 82, "Called telephone", "mid") + text(560, 262, "hook switch", "mid") +
    flow("f-ac", "ac", "M60 143V105H232H268H318H360H480V235H360H318H268H232H60V197") + flow("f-trip", "dc", "M60 143V105H480H560V235H360H60V197") +
    flow("f-talk", "dc", "M150 48V40H232L268 105H560V235H268L232 300H150") + coil(126, 105, "F", "c-f") + coil(196, 40, "D", "c-d1") + coil(196, 300, "D", "c-d2");
}

const set = (id, cls, on) => $(id).classList.toggle(cls, !!on);
const at = (id, d) => { const el = $(id); if (el.getAttribute("d") !== d) el.setAttribute("d", d); };
let drift = 0;
export function update(s, call, id, dt) {
  const c = s.C, e = c.E === 1, landed = !["idle", "offhook", "findup", "findacross", "dialtone", "dial1", "hunt", "dial2", "dial3", "release"].includes(id);
  set("far-busy", "ghost", !(landed && call.busy)); set("far-free", "ghost", !(landed && !call.busy)); set("near-co", "ghost", !(landed && !call.busy));
  set("c-co", "pulled", s.CO2 && !call.busy); set("c-g", "pulled", c.G); set("c-k", "pulled", c.K);
  at("c-e", e ? "M190 135L228 75" : "M190 135L228 195");
  set("f-busy", "on", landed && call.busy && e); set("f-free", "on", landed && !call.busy && !e);
  const f = c.F === 1, k = c.K === 1;
  set("c-f", "pulled", f); set("c-d1", "pulled", c.D); set("c-d2", "pulled", c.D);
  at("c-f1", f ? "M268 105L232 40" : "M268 105H232"); at("c-f2", f ? "M268 235L232 300" : "M268 235H232");
  at("c-k1", k ? "M318 105H360" : "M318 105L354 86"); at("c-k2", k ? "M318 235H360" : "M318 235L354 216");
  const lifted = s.hook2 < 0.05; at("c-hook", lifted ? "M560 172V135" : "M560 172L542 139");
  set("f-ac", "on", k && !f && s.ac); set("f-trip", "on", k && !f && s.dc > 0.3); set("f-talk", "on", f && lifted);
  drift = (drift + dt * 26) % 15;
  for (const name of ["f-busy", "f-free", "f-trip", "f-talk"]) $(name).style.strokeDashoffset = -drift;
  $("f-ac").style.strokeDashoffset = s.wave * 7;
}

const SLEEVE = {
  busy: "The line is in use, so its sleeve is grounded. Current flows from that ground through G to battery. G pulls in, locks itself, and sends busy tone.",
  test: "A free line’s sleeve goes to battery through its own cut-off relay. G has battery on both sides, so it stays still. When E lets go, the wiper meets K instead, and K and CO pull in together.",
};
const PAIR = {
  test: "Until the test has passed, K stays open and nothing reaches the called line.",
  inject: "K has closed. Alternating current passes through F’s winding and resting contacts, down the line and through the bell. The capacitor passes it but blocks direct current. F ignores alternating current.",
  ring: "The generator’s cam lets ringing through for two seconds in six. In the silent four, 48 volts of direct current still waits on the line, blocked by the capacitor.",
  trip: "The hook switch closes a path around the capacitor. For the first time direct current flows, and it flows through F. That is how the exchange detects the answer.",
  stop: "F has moved both wires off the generator. Ringing stops at once and cannot return. The line now draws talking current through D, which pulls in.",
  busy: "K never closes on a busy line, so no ringing is sent and the conversation there is not disturbed.",
};
PAIR.talk = PAIR.stop;
export function describe(id, call) {
  const known = PAIR[id];
  $("sleeve-text").textContent = known ? SLEEVE[call.busy ? "busy" : "test"] : "Waiting for the third digit to put the wiper on a line.";
  $("pair-text").textContent = known || "Resting. F’s contacts are set to the generator, and K holds the line off.";
}
