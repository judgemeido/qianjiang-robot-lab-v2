import type { AudioSynthAPI } from './game-contract';

type AudioContextConstructor = typeof AudioContext;

function resolveAudioContext(): AudioContextConstructor | undefined {
  if (typeof window === 'undefined') return undefined;
  const host = window as Window & { webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? host.webkitAudioContext;
}

export function createAudioSynth(initialMuted = false): AudioSynthAPI {
  let context: AudioContext | undefined;
  let muted = initialMuted;

  const getContext = (): AudioContext | undefined => {
    const AudioContextClass = resolveAudioContext();
    if (!AudioContextClass) return undefined;
    try {
      context ??= new AudioContextClass();
      if (context.state === 'suspended') void context.resume().catch(() => undefined);
      return context;
    } catch {
      return undefined;
    }
  };

  const tone = (freq: number, dur = 0.08, type: OscillatorType = 'square', gain = 0.035): void => {
    if (muted || !Number.isFinite(freq) || !Number.isFinite(dur) || !Number.isFinite(gain)) return;
    const audio = getContext();
    if (!audio) return;
    try {
      const now = audio.currentTime;
      const duration = Math.max(0.018, Math.min(dur, 4));
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      const peak = Math.max(0.0001, Math.min(Math.abs(gain), 0.18));
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(20, Math.min(freq, 20000)), now);
      envelope.gain.setValueAtTime(0.0001, now);
      envelope.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.008, duration * 0.25));
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(envelope);
      envelope.connect(audio.destination);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
      oscillator.start(now);
      oscillator.stop(now + duration + 0.005);
    } catch {
      // Audio is an enhancement; unavailable or restricted audio must never break gameplay.
    }
  };

  const api: AudioSynthAPI = {
    tone,
    click: () => tone(920, 0.028, 'square', 0.025),
    switch: () => { tone(410, 0.045, 'triangle', 0.03); tone(610, 0.035, 'square', 0.012); },
    servo: (pitch = 520) => { tone(pitch * 0.72, 0.11, 'sawtooth', 0.016); tone(pitch, 0.09, 'triangle', 0.014); },
    bounce: (intensity = 1) => tone(145 + Math.max(0, Math.min(intensity, 3)) * 68, 0.12, 'triangle', 0.045),
    parry: (perfect = false) => { tone(perfect ? 1240 : 760, 0.075, 'triangle', 0.045); if (perfect) tone(1860, 0.06, 'sine', 0.022); },
    impact: (power = 1) => { const strength = Math.max(0, Math.min(power, 3)); tone(62 + strength * 28, 0.16, 'sine', 0.075); tone(155 + strength * 42, 0.07, 'square', 0.018); },
    warn: () => { tone(310, 0.11, 'square', 0.025); tone(270, 0.13, 'square', 0.022); },
    success: () => { tone(660, 0.09, 'triangle', 0.035); if (typeof window !== 'undefined') window.setTimeout(() => tone(880, 0.13, 'triangle', 0.035), 95); },
    setMuted: (value) => { muted = value; },
    isMuted: () => muted,
  };
  return api;
}

export const audioSynth = createAudioSynth();
export default audioSynth;
