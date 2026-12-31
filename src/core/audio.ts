/**
 * Offline Web Audio API ambient sound mixer (zero external audio files needed).
 * Channels: rain, brown (deep noise), white (soft air), drone (warm harmonic pad).
 */

export type AmbientChannelId = 'rain' | 'brown' | 'white' | 'drone';

class AmbientMixerEngine {
  private ctx: AudioContext | null = null;
  private gains = new Map<AmbientChannelId, GainNode>();
  private initialized = false;

  private ensureInit() {
    if (this.initialized) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Helper noise buffer
    const createNoiseBuffer = (type: 'white' | 'brown' | 'pink') => {
      const sampleRate = ctx.sampleRate;
      const length = sampleRate * 3;
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'white') {
          data[i] = white * 0.25;
        } else if (type === 'brown') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.8;
        } else {
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.950 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.02) * 1.4;
        }
      }
      return buffer;
    };

    const addLoopChannel = (id: AmbientChannelId, buffer: AudioBuffer, filterFreq?: number, q = 0.8) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      if (filterFreq) {
        const filter = ctx.createBiquadFilter();
        filter.type = id === 'rain' ? 'bandpass' : 'lowpass';
        filter.frequency.value = filterFreq;
        filter.Q.value = q;
        src.connect(filter);
        filter.connect(gain);
      } else {
        src.connect(gain);
      }
      gain.connect(ctx.destination);
      src.start();
      this.gains.set(id, gain);
    };

    addLoopChannel('rain', createNoiseBuffer('pink'), 1100, 0.55);
    addLoopChannel('brown', createNoiseBuffer('brown'), 380, 0.7);
    addLoopChannel('white', createNoiseBuffer('white'), 2200, 0.4);

    // Warm harmonic focus drone (A2 + E3 sine pair)
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    [110, 164.81].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      const og = ctx.createGain();
      og.gain.value = idx === 0 ? 0.14 : 0.05;
      osc.connect(og);
      og.connect(lp);
      osc.start();
    });
    lp.connect(droneGain);
    droneGain.connect(ctx.destination);
    this.gains.set('drone', droneGain);

    this.initialized = true;
  }

  setLevel(id: AmbientChannelId, level01: number) {
    if (level01 > 0) this.ensureInit();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' && level01 > 0) {
      void this.ctx.resume();
    }
    const g = this.gains.get(id);
    if (!g) return;
    const target = Math.max(0, Math.min(1, level01)) * 0.35;
    g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
  }

  muteAll() {
    if (!this.ctx) return;
    this.gains.forEach((g) => g.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.1));
  }
}

export const ambientMixer = new AmbientMixerEngine();
