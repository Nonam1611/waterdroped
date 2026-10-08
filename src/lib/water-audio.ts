// Procedural water sounds via Web Audio (no files to download).
let ctx: AudioContext | null = null;
let master: GainNode, rainGain: GainNode, waveGain: GainNode;

function noiseBuffer(c: AudioContext) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function loop(c: AudioContext, filter: BiquadFilterNode, out: GainNode) {
  const s = c.createBufferSource(); s.buffer = noiseBuffer(c); s.loop = true;
  s.connect(filter).connect(out); s.start();
}

export function startAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
    rainGain = ctx.createGain(); rainGain.gain.value = 0; rainGain.connect(master);
    waveGain = ctx.createGain(); waveGain.gain.value = 0; waveGain.connect(master);
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2500;
    loop(ctx, hp, rainGain);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
    loop(ctx, lp, waveGain);
    // Slow swell for lapping waves.
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
    const depth = ctx.createGain(); depth.gain.value = 0.05;
    lfo.connect(depth).connect(waveGain.gain); lfo.start();
  }
  void ctx.resume();
  waveGain.gain.setTargetAtTime(0.07, ctx.currentTime, 0.8);
}

export function stopAudio() { if (ctx) void ctx.suspend(); }

export function setRainSound(on: boolean) {
  if (ctx) rainGain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.6);
}

export function plink(strength = 1) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  const f = 500 + Math.random() * 500;
  o.type = "sine"; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.4, t + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 * strength, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.3);
}
