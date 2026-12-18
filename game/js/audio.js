// audio.js — tiny WebAudio chimes, synthesized live; no sound files at all.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

const MELODIES = {
  select: [[660, 0, 0.09]],
  play:   [[392, 0, 0.12], [587, 0.06, 0.16]],
  foePlay:[[330, 0, 0.12], [262, 0.07, 0.16]],
  hit:    [[160, 0, 0.22, 'triangle', 0.2], [98, 0.02, 0.28, 'triangle', 0.16]],
  shield: [[880, 0, 0.14], [1175, 0.05, 0.18]],
  draw:   [[523, 0, 0.08], [784, 0.05, 0.1]],
  win:    [[523, 0, 0.22], [659, 0.14, 0.22], [784, 0.28, 0.3], [1047, 0.44, 0.5]],
  loss:   [[392, 0, 0.3], [330, 0.22, 0.3], [262, 0.44, 0.55]],
};

export function sfx(name) {
  if (muted || !MELODIES[name]) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const now = ctx.currentTime;
    for (const [freq, delay, dur, type, gain] of MELODIES[name]) {
      tone(freq, now + delay, dur, type ?? 'sine', gain ?? 0.12);
    }
  } catch { /* sound is decoration; never break the game for it */ }
}
