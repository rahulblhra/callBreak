// Lightweight synthesized Web Audio API sound effects (zero external files)

let audioCtx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(value: boolean) {
  enabled = value;
}

function getCtx(): AudioContext | null {
  if (!enabled) return null;
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playNoiseBurst(duration: number, freq: number, gainLevel: number, q = 1.6) {
  const ctx = getCtx();
  if (!ctx) return;

  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, ctx.currentTime);
  filter.Q.setValueAtTime(q, ctx.currentTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainLevel, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
}

function playTone(
  freq: number,
  duration: number,
  gainLevel: number,
  type: OscillatorType = 'triangle',
  delay = 0,
) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainLevel, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playCardSound(isTrump = false) {
  // Crisp paper snap
  playNoiseBurst(0.075, isTrump ? 1300 : 2100, isTrump ? 0.17 : 0.12, 1.4);
  if (isTrump) {
    // Subtle authoritative low thump when a Spade trumps
    playTone(145, 0.11, 0.09, 'sine');
  }
}

export function playDealSound() {
  playNoiseBurst(0.045, 2500, 0.07, 1.8);
}

export function playBidSound() {
  playTone(520, 0.08, 0.06, 'sine');
  playTone(660, 0.1, 0.045, 'triangle', 0.04);
}

export function playErrorSound() {
  playTone(190, 0.12, 0.08, 'sawtooth');
  playTone(150, 0.14, 0.06, 'triangle', 0.04);
}

export function playTrickWinSound(isHuman: boolean) {
  if (isHuman) {
    playTone(523.25, 0.16, 0.08, 'triangle', 0);
    playTone(659.25, 0.18, 0.08, 'triangle', 0.07);
    playTone(783.99, 0.24, 0.09, 'sine', 0.14);
  } else {
    playNoiseBurst(0.09, 1000, 0.08, 1.1);
    playTone(310, 0.12, 0.045, 'sine');
  }
}

export function playRoundEndSound(didMakeBid: boolean) {
  if (didMakeBid) {
    playTone(523.25, 0.2, 0.07, 'triangle', 0);
    playTone(659.25, 0.2, 0.07, 'triangle', 0.09);
    playTone(783.99, 0.22, 0.075, 'triangle', 0.18);
    playTone(1046.5, 0.42, 0.09, 'sine', 0.28);
  } else {
    playTone(349.23, 0.22, 0.07, 'triangle', 0);
    playTone(311.13, 0.24, 0.07, 'triangle', 0.13);
    playTone(261.63, 0.36, 0.07, 'sine', 0.26);
  }
}

export function playGameWinSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.55 : 0.2, 0.08, 'triangle', idx * 0.085);
  });
}

export function playPassSound() {
  playTone(260, 0.08, 0.05, 'sine');
  playTone(215, 0.1, 0.04, 'triangle', 0.04);
}

export function playTrumpSelectSound() {
  playTone(440, 0.12, 0.07, 'triangle', 0);
  playTone(554.37, 0.14, 0.075, 'triangle', 0.06);
  playTone(659.25, 0.22, 0.085, 'sine', 0.12);
}
