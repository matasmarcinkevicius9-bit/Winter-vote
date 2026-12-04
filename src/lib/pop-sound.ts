"use client";

/**
 * Party-popper sound made with the Web Audio API (no audio file).
 * Phones only allow sound after a tap, so call unlockAudio() inside the tap handler,
 * then playPop() when the vote is confirmed.
 */
let ctx: AudioContext | null = null;

export function unlockAudio(): void {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume();
    // play a silent blip so iOS fully unlocks audio during the tap
    const o = ctx.createOscillator(), g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.01);
  } catch { /* sound is optional */ }
}

function noiseBurst(c: AudioContext, at: number, dur: number, freq: number, vol: number) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(at);
}

function chime(c: AudioContext, at: number, freq: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = "sine"; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
  o.connect(g).connect(c.destination);
  o.start(at); o.stop(at + 0.55);
}

export function playPop(): void {
  try {
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    // two popper "pops" (left and right cannon), then a sparkle
    noiseBurst(ctx, t, 0.12, 1800, 0.9);
    noiseBurst(ctx, t + 0.07, 0.12, 1400, 0.8);
    noiseBurst(ctx, t + 0.02, 0.5, 6000, 0.12); // confetti rustle
    [1568, 2093, 2637, 3136].forEach((f, i) => chime(ctx!, t + 0.18 + i * 0.07, f, 0.08));
  } catch { /* sound is optional */ }
}
