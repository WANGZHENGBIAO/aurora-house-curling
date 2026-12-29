// Generated WebAudio sounds: ice rumble, stone clack, sweeping, scoring chime.
let ctx = null, master = null, slideGain = null, muted = false;
export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.55; master.connect(ctx.destination);
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
    slideGain = ctx.createGain(); slideGain.gain.value = 0;
    src.connect(filter).connect(slideGain).connect(master); src.start();
  } catch { ctx = null; }
}
export function setSlideLevel(level, sweeping) {
  if (!ctx || !slideGain) return;
  slideGain.gain.setTargetAtTime(Math.min(0.22, level * 0.2) * (sweeping ? 1.7 : 1), ctx.currentTime, 0.08);
}
export function clack(strength) {
  if (!ctx) return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = "triangle"; osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
  gain.gain.setValueAtTime(0.12 + strength * 0.3, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.13);
}
export function chime(good) {
  if (!ctx) return;
  const notes = good ? [659, 880, 1318] : [440, 349];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.16, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain).connect(master); osc.start(t); osc.stop(t + 0.55);
  });
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}
