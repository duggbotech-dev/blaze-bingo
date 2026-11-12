// The call sound is synthesised with Web Audio, so there is no audio file to ship or load.
let ctx: AudioContext | null = null;

function tone(ac: AudioContext, freq: number, start: number, length: number): void {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

/** Two-note chime played when a new number is called. */
export function playCall(): void {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + 0.01;
    tone(ctx, 784, t, 0.22);
    tone(ctx, 1175, t + 0.14, 0.4);
  } catch {
    /* no audio device: stay silent */
  }
}
