// Exchange sounds, made on the spot: tones by amplitude modulation, clicks from noise, a two-gong bell.
let ctx = null, out, tone, toneName = "", bellTimer = 0, bellSide = 0;
export function enable(on) {
  if (on && !ctx) {
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = 0.5; out.connect(ctx.destination);
  }
  if (ctx) on ? ctx.resume() : ctx.suspend();
}
const TONES = { dial: [600, 120, null], busy: [600, 120, [0.5, 0.5]], reorder: [600, 120, [0.25, 0.25]], ringback: [420, 40, null] };
export function setTone(name) {
  if (!ctx || name === toneName) return;
  toneName = name; if (tone) { tone.stop(); tone = null; }
  if (!TONES[name]) return;
  const [freq, mod, gate] = TONES[name], a = ctx.createOscillator(), m = ctx.createOscillator(), depth = ctx.createGain(), g = ctx.createGain(), sw = ctx.createGain(), all = [a, m];
  a.frequency.value = freq; m.frequency.value = mod; depth.gain.value = 0.5; g.gain.value = 0.5; sw.gain.value = 0.12;
  m.connect(depth).connect(g.gain); a.connect(g).connect(sw).connect(out);
  if (gate) {
    const lfo = ctx.createOscillator(), amp = ctx.createGain(); lfo.type = "square"; lfo.frequency.value = 1 / (gate[0] + gate[1]);
    sw.gain.value = 0.06; amp.gain.value = 0.06; lfo.connect(amp).connect(sw.gain); all.push(lfo);
  }
  all.forEach((o) => o.start()); tone = { stop: () => all.forEach((o) => o.stop()) };
}
export function click(strong = 1) {
  if (!ctx || ctx.state !== "running") return;
  const n = Math.floor(ctx.sampleRate * 0.03), buf = ctx.createBuffer(1, n, ctx.sampleRate), data = buf.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.16));
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 1.2; g.gain.value = 0.7 * strong;
  s.connect(f).connect(g).connect(out); s.start();
}
export function bell(on) {
  if (!ctx || !on) { clearInterval(bellTimer); bellTimer = 0; return; }
  if (bellTimer) return;
  bellTimer = setInterval(() => {
    bellSide ^= 1;
    for (const [ratio, level] of [[1, 0.09], [2.76, 0.05], [5.4, 0.02]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.frequency.value = (bellSide ? 1040 : 1250) * ratio; g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.5);
    }
  }, 50);
}
