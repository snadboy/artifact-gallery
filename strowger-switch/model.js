// The call as a timeline. at(t) returns the state of every relay, magnet, shaft and wire at time t,
// so the drawing, the traces and the sounds all read one model. Times inside a stage are real seconds.
export const CALLER = "257";
export const PULSE = 0.1, BREAK = 0.06;      // ten pulses a second, loop open for 60% of each
export const RINGING = 20;                   // cycles a second
export const SLOW_RELEASE = 0.2;             // how long relays B, C and E hold without current
const HUNT = 0.05;                           // one self-driven step (illustrative)
const count = (digit) => digit || 10;        // dialling 0 sends ten pulses

export const busyTrunks = (level) => (level * 3 + 1) % 4;   // busy trunks before the first idle one
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const steps = (n, start, period, t) => { let sum = 0; for (let i = 0; i < n; i++) sum += ease((t - start - i * period) / 0.035); return sum; };
const pulsing = (n, start, period, on, t) => { const u = t - start; return u >= 0 && u < n * period && u % period < on ? 1 : 0; };

const rest = () => ({
  hook: 1, hook2: 1, dial: 0, loop: 0, L: 0, CO: 0, CO2: 0, ring: 0, tone: "", ac: 0, wave: 0, dc: 0, cam: 0, path: 0, probe: 0, talk: 0,
  F: { z: 0, r: 0, v: 0, m: 0, x: 0, A: 0, E: 0, F: 0, D: 0 },
  S: { z: 0, r: 0, v: 0, m: 0, x: 0, A: 0, B: 0, C: 0, E: 0, F: 0 },
  C: { z: 0, r: 0, v: 0, m: 0, x: 0, A: 0, B: 0, C: 0, E: 0, K: 0, G: 0, F: 0, D: 0 },
});
const copy = (s) => ({ ...s, F: { ...s.F }, S: { ...s.S }, C: { ...s.C } });

// Winding the dial, then the pulses it sends as it runs back. `sw` is the switch that counts them.
function dialling(digit, key, magnet, axis, slow, tail = SLOW_RELEASE + 0.12) {
  const n = count(digit), wind = 0.3 + 0.03 * n, start = wind + 0.12 + PULSE;
  const last = start + (n - 1) * PULSE + BREAK, done = last + SLOW_RELEASE;
  return {
    length: last + tail,
    run(t, s) {
      const sw = s[key];
      s.dial = t < wind ? (n + 1) * ease(t / wind) : Math.max(0, Math.min(n + 1, n + 1 - (t - wind - 0.12) / PULSE));
      const open = pulsing(n, start, PULSE, BREAK, t);
      s.loop = open ? 0 : 1; sw.A = s.loop; sw[magnet] = open;
      sw[axis] = steps(n, start, PULSE, t);
      sw[slow] = t >= start && t < done ? 1 : 0;
      if (t >= start) s.tone = "";
    },
  };
}

export function build({ number, line = "idle", trunks = "some", answer = "ring", pace = "slow" }) {
  const [d1, d2, d3] = [...number].map(Number), [c1, c2, c3] = [...CALLER].map(Number);
  const slow = pace === "slow" ? 4 : 1;
  const level = count(d1), free = busyTrunks(level) + 1, blocked = trunks === "all";
  const own = number === CALLER, busy = line === "busy" || own;
  const inUse = busy && !own;
  const list = [];
  const add = (id, length, run, { k = slow, dwell = pace === "slow" ? 1.6 : 0.5 } = {}) => list.push({ id, length, run, k, dwell });

  add("idle", 0.3, () => {});
  add("offhook", 0.45, (t, s) => { s.hook = 1 - ease(t / 0.25); s.loop = t > 0.25 ? 1 : 0; s.L = t > 0.3 ? 1 : 0; s.path = s.loop; });
  const up = count(c2), across = count(c3);
  add("findup", 0.12 + up * HUNT, (t, s) => {
    s.F.A = t > 0.03 ? 1 : 0; s.F.z = steps(up, 0.08, HUNT, t); s.F.v = pulsing(up, 0.08, HUNT, HUNT * 0.55, t);
    s.F.E = t > 0.08 + (up - 1) * HUNT + 0.04 ? 1 : 0;
  });
  add("findacross", 0.25 + across * HUNT, (t, s) => {
    const end = 0.05 + across * HUNT;
    s.F.r = steps(across, 0.05, HUNT, t); s.F.m = pulsing(across, 0.05, HUNT, HUNT * 0.55, t);
    if (t > end) { s.F.F = 1; s.CO = 1; s.F.E = 0; }
    if (t > end + 0.05) { s.L = 0; s.F.A = 0; s.F.D = 1; s.path = 2; }
  });
  add("dialtone", 0.35, (t, s) => { s.S.A = t > 0.04 ? 1 : 0; s.S.B = t > 0.09 ? 1 : 0; s.tone = t > 0.12 ? "dial" : ""; });
  const first = dialling(d1, "S", "v", "z", "C");
  add("dial1", first.length, first.run);
  const hops = blocked ? 11 : free;
  add("hunt", 0.35 + hops * HUNT * 1.6, (t, s) => {
    const beat = HUNT * 1.6, end = 0.08 + hops * beat;
    s.S.E = t > 0.02 && t < end ? 1 : 0; s.S.r = steps(hops, 0.08, beat, t); s.S.m = pulsing(hops, 0.08, beat, beat * 0.5, t);
    s.probe = t > 0.1 && t < end - beat * 0.6 ? 1 : 0;
    if (blocked) { if (t > end) s.tone = "reorder"; return; }
    if (t > end) { s.S.F = 1; s.path = 3; }
    if (t > end + 0.04) { s.C.A = 1; s.S.A = 0; }
    if (t > end + 0.08) s.C.B = 1;
    if (t > end + 0.2) s.S.B = 0;
  });
  if (!blocked) {
    const tens = dialling(d2, "C", "v", "z", "C"), units = dialling(d3, "C", "m", "r", "E", 0.05);
    add("dial2", tens.length, tens.run);
    add("dial3", units.length, units.run);
    // The sleeve is tested the moment the wiper lands, while relay E still holds. E lets go 0.2 s after the last pulse.
    const eased = pace === "slow" ? 10 : 1, held = SLOW_RELEASE - 0.05;
    add("test", 0.4, (t, s) => {
      s.C.E = t < held ? 1 : 0;
      if (busy) { s.C.G = t > 0.04 ? 1 : 0; return; }
      if (t > held + 0.05) { s.C.K = 1; s.CO2 = 1; s.path = 4; }
    }, { k: eased });
    if (busy) add("busy", 0.4, (t, s) => { s.tone = t > 0.04 ? "busy" : ""; }, { dwell: pace === "slow" ? 4 : 2.5 });
    else {
      const ringing = (s, on, t) => { s.ring = s.ac = on ? 1 : 0; s.wave = on ? Math.sin(2 * Math.PI * RINGING * t) : 0; s.tone = on ? "ringback" : ""; };
      const during = answer === "ring", ringFor = during ? 7 : 4.5;
      add("inject", 0.5, (t, s) => { ringing(s, t > 0.05, t - 0.05); s.cam = Math.max(0, t - 0.05); }, { k: eased, dwell: 0 });
      // Two seconds of ringing, four of silence, shown at its true rate.
      add("ring", ringFor, (t, s) => { s.cam = 0.45 + t; ringing(s, s.cam % 6 < 2, t); }, { k: 1, dwell: 0 });
      add("trip", 0.4, (t, s) => {
        s.hook2 = 1 - ease(t / 0.12); s.dc = ease((t - 0.12) / 0.05); s.cam = 0.45 + ringFor + t;
        ringing(s, during && t < 0.36, t); if (t >= 0.36) s.C.F = 1;
      }, { k: eased, dwell: pace === "slow" ? 1 : 0 });
      add("stop", 0.3, (t, s) => { ringing(s, false, 0); s.C.D = t > 0.08 ? 1 : 0; s.talk = t > 0.12 ? 1 : 0; }, { k: eased, dwell: pace === "slow" ? 2 : 1 });
      add("talk", 0.6, () => {}, { dwell: 2.5 });
    }
  }
  add("release", 1.1, (t, s, from) => {
    s.hook = ease(t / 0.2); s.hook2 = inUse ? 0 : Math.max(from.hook2, ease(t / 0.2)); s.tone = ""; s.talk = 0; s.dc = 0; s.probe = 0;
    if (t < 0.2) return;
    s.loop = 0; s.path = 0; s.C.A = 0; s.S.A = 0; s.C.D = 0;
    if (t < 0.2 + SLOW_RELEASE) return;
    s.CO = 0; s.CO2 = inUse ? 1 : 0;
    for (const key of ["F", "S", "C"]) {
      const sw = s[key], was = from[key], u = t - 0.4;
      for (const relay of Object.keys(sw)) if (relay.length === 1 && /[A-Z]/.test(relay)) sw[relay] = 0;
      const moving = was.z > 0 ? 1 : 0;
      sw.x = moving && u < 0.5 ? 1 : 0;
      sw.r = was.r * (1 - ease((u - 0.05) / 0.2));
      sw.z = was.z * (1 - ease((u - 0.28) / 0.16));
    }
  }, { dwell: 0.5 });

  let clock = 0, state = rest();
  if (inUse) { state.hook2 = 0; state.CO2 = 1; }   // someone is already talking on the called line
  for (const stage of list) {
    stage.t0 = clock; stage.from = state;
    clock += stage.length * stage.k + stage.dwell; stage.t1 = clock;
    state = copy(stage.from); stage.run(stage.length, state, stage.from);
  }
  const stageAt = (t) => { let i = list.length - 1; while (i > 0 && list[i].t0 > t) i--; return i; };
  const inStage = (i, local) => { const g = list[i], s = copy(g.from); g.run(Math.min(g.length, local), s, g.from); return s; };
  return {
    caller: CALLER, number, answer, blocked, busy, own, free, level, stages: list, total: clock, stageAt, inStage,
    at(t) { const i = stageAt(t), s = inStage(i, Math.max(0, t - list[i].t0) / list[i].k); s.stage = i; return s; },
  };
}
