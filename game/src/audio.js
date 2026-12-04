let context = null;

export function ensureAudio() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (AudioCtor) context = new AudioCtor();
  }
  if (context?.state === "suspended") context.resume();
  return context;
}

export function playTone(kind) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const notes = {
    scan: [520, 780, 1040],
    discovery: [440, 660, 880, 1320],
    course: [330, 495],
    warning: [180, 140],
    land: [240, 360, 300],
  }[kind] || [440];
  notes.forEach((freq, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + index * 0.07;
    osc.type = kind === "warning" ? "sawtooth" : "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.2);
  });
}
