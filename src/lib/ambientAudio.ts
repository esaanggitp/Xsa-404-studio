import { MusicMood } from '../types/studio';

export interface AmbientGraphHandle {
  stop: () => void;
}

const MOOD_FREQS: Record<Exclude<MusicMood, 'none'>, number[]> = {
  'ancient-mystic': [110, 164.81, 220, 261.63], // A minor drone
  'epic-orchestral': [98, 146.83, 196, 293.66], // G fifths
  'deep-cosmos': [73.42, 110, 146.83, 219.99], // D cosmic pad
  'gentle-history': [130.81, 196, 246.94, 329.63], // C maj7 warm pad
};

export function startAmbientDrone(
  ctx: AudioContext,
  destination: AudioNode,
  mood: MusicMood,
  volume = 0.12,
): AmbientGraphHandle {
  if (mood === 'none') {
    return { stop: () => {} };
  }

  const freqs = MOOD_FREQS[mood] || MOOD_FREQS['ancient-mystic'];
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  masterGain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.01), ctx.currentTime + 1.2);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(520, ctx.currentTime);
  filter.Q.setValueAtTime(0.7, ctx.currentTime);

  filter.connect(masterGain);
  masterGain.connect(destination);

  const oscs: OscillatorNode[] = [];
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(0.14, ctx.currentTime);
  lfoGain.gain.setValueAtTime(160, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f, ctx.currentTime);
    osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime);
    oscGain.gain.setValueAtTime(0.24 / (idx + 1), ctx.currentTime);
    osc.connect(oscGain);
    oscGain.connect(filter);
    osc.start();
    oscs.push(osc);
  });

  return {
    stop: () => {
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
        setTimeout(() => {
          oscs.forEach((o) => {
            try {
              o.stop();
              o.disconnect();
            } catch {
              // ignore
            }
          });
          try {
            lfo.stop();
            lfo.disconnect();
            filter.disconnect();
            masterGain.disconnect();
          } catch {
            // ignore
          }
        }, 350);
      } catch {
        // ignore
      }
    },
  };
}
