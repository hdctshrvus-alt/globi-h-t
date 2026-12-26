/* Все звуки синтезируются на лету, поэтому никаких аудиофайлов. */
let ctx;
export function audioContext() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
window.addEventListener('pointerdown', () => audioContext(), { once: true });

export const soundsOn = () => {
  try {
    return localStorage.getItem('gam:sounds') !== 'off';
  } catch {
    return true;
  }
};

function tone(freq, { at = 0, dur = 0.12, type = 'sine', gain = 0.08, to } = {}) {
  const ac = audioContext();
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const vol = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  vol.gain.setValueAtTime(0.0001, t);
  vol.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(vol).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  send: () => soundsOn() && tone(420, { to: 880, dur: 0.1 }),
  receive: () => soundsOn() && (tone(660, { dur: 0.09 }), tone(990, { at: 0.08, dur: 0.14 })),
  pop: () => soundsOn() && tone(300, { to: 700, dur: 0.07, type: 'triangle' }),
  nudge: () => soundsOn() && [0, 0.07, 0.14, 0.21].forEach((at) => tone(120, { at, dur: 0.06, type: 'square' })),
};

/** Мелодия звонка; возвращает функцию остановки. */
export function ringtone(outgoing = false) {
  if (!soundsOn()) return () => {};
  const play = () => {
    if (outgoing) tone(425, { dur: 0.9, gain: 0.05 });
    else [523, 659, 784, 659, 1047].forEach((f, i) => tone(f, { at: i * 0.13, dur: 0.18, type: 'triangle' }));
  };
  play();
  const id = setInterval(play, outgoing ? 3000 : 1800);
  return () => clearInterval(id);
}
