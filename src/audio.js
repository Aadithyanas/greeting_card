import { mulberry32, clamp } from './utils.js';

export class AudioEngine {
  constructor() {
    this.context = null;
    this.master = null;
    this.effects = null;
    this.reverbSend = null;
    this.music = null;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.soundEnabled = false;
    this.musicEnabled = false;
    this.volume = 0.6;
    this.musicTimer = null;
    this.noteIndex = 0;
    this.noiseBuffer = null;
  }

  ensure() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.context = new Context();
    this.master = this.context.createGain();
    this.effects = this.context.createGain();
    this.music = this.context.createGain();
    this.ambientGain = this.context.createGain();

    this.master.gain.value = this.volume;
    this.effects.gain.value = 0;
    this.music.gain.value = 0;
    this.ambientGain.gain.value = 0;

    // Spatial algorithmic delay-reverb bus for lush cathedral/snowfield acoustics
    const delayL = this.context.createDelay(0.6);
    const delayR = this.context.createDelay(0.6);
    delayL.delayTime.value = 0.24;
    delayR.delayTime.value = 0.37;
    const fbL = this.context.createGain();
    const fbR = this.context.createGain();
    fbL.gain.value = 0.34;
    fbR.gain.value = 0.32;
    const dampFilter = this.context.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.value = 2600;
    const wetGain = this.context.createGain();
    wetGain.gain.value = 0.32;

    this.reverbSend = this.context.createGain();
    this.reverbSend.gain.value = 0.45;
    this.reverbSend.connect(delayL);
    this.reverbSend.connect(delayR);
    delayL.connect(dampFilter);
    delayR.connect(dampFilter);
    dampFilter.connect(fbL);
    fbL.connect(delayR);
    dampFilter.connect(fbR);
    fbR.connect(delayL);
    dampFilter.connect(wetGain);
    wetGain.connect(this.master);

    this.effects.connect(this.master);
    this.effects.connect(this.reverbSend);
    this.music.connect(this.master);
    this.music.connect(this.reverbSend);
    this.ambientGain.connect(this.master);
    this.master.connect(this.context.destination);

    // Filtered pink-brown noise buffer for soft polar wind & fireworks
    const length = this.context.sampleRate * 3;
    this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const channel = this.noiseBuffer.getChannelData(0);
    const random = mulberry32(1225);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = random() * 2 - 1;
      last = last * 0.985 + white * 0.015;
      channel[i] = last * 4.2;
    }

    // Continuous subtle Arctic night breeze bed
    const windSource = this.context.createBufferSource();
    windSource.buffer = this.noiseBuffer;
    windSource.loop = true;
    this.ambientFilter = this.context.createBiquadFilter();
    this.ambientFilter.type = 'bandpass';
    this.ambientFilter.frequency.value = 320;
    this.ambientFilter.Q.value = 1.4;
    windSource.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientGain);
    windSource.start();
  }

  setSound(enabled) {
    this.soundEnabled = enabled;
    if (enabled) this.ensure();
    if (this.context) {
      this.effects.gain.setTargetAtTime(enabled ? 0.72 : 0, this.context.currentTime, 0.08);
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.055 : 0, this.context.currentTime, 0.65);
    }
  }

  setWind(strength = 0) {
    if (!this.soundEnabled || !this.context || !this.ambientFilter) return;
    const mag = clamp(Math.abs(strength), 0, 2);
    this.ambientFilter.frequency.setTargetAtTime(280 + mag * 360, this.context.currentTime, 0.25);
    this.ambientGain.gain.setTargetAtTime(0.05 + mag * 0.06, this.context.currentTime, 0.25);
  }

  setMusic(enabled) {
    this.musicEnabled = enabled;
    if (enabled) {
      this.ensure();
      if (!this.context) return;
      this.music.gain.setTargetAtTime(0.24, this.context.currentTime, 0.4);
      this.startMusic();
    } else {
      if (this.context) this.music.gain.setTargetAtTime(0, this.context.currentTime, 0.25);
      clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  setVolume(value) {
    this.volume = value;
    if (this.context) this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.05);
  }

  startMusic() {
    if (this.musicTimer || !this.context) return;
    // Festive Christmas "Jingle Bells" melody on handbells, glockenspiel & sleigh bells (C major)
    const JINGLE_BELLS = [
      // "Jingle bells, jingle bells, jingle all the way"
      { m: 76, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 2, sleigh: true },
      { m: 76, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 2, sleigh: true },
      { m: 76, b: 1, bass: 55, sleigh: true }, { m: 79, b: 1 }, { m: 72, b: 1.5, sleigh: true }, { m: 74, b: 0.5 },
      { m: 76, b: 4, bass: 48, sleigh: true },
      // "Oh what fun it is to ride in a one-horse open sleigh, hey!"
      { m: 77, b: 1, bass: 53, sleigh: true }, { m: 77, b: 1 }, { m: 77, b: 1.5, sleigh: true }, { m: 77, b: 0.5 },
      { m: 77, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 1, sleigh: true }, { m: 76, b: 0.5 }, { m: 76, b: 0.5 },
      { m: 76, b: 1, bass: 50, sleigh: true }, { m: 74, b: 1 }, { m: 74, b: 1, sleigh: true }, { m: 76, b: 1 },
      { m: 74, b: 2, bass: 55, sleigh: true }, { m: 79, b: 2, sleigh: true },
      // "Jingle bells, jingle bells, jingle all the way"
      { m: 76, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 2, sleigh: true },
      { m: 76, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 2, sleigh: true },
      { m: 76, b: 1, bass: 55, sleigh: true }, { m: 79, b: 1 }, { m: 72, b: 1.5, sleigh: true }, { m: 74, b: 0.5 },
      { m: 76, b: 4, bass: 48, sleigh: true },
      // "Oh what fun it is to ride in a one-horse open sleigh!"
      { m: 77, b: 1, bass: 53, sleigh: true }, { m: 77, b: 1 }, { m: 77, b: 1.5, sleigh: true }, { m: 77, b: 0.5 },
      { m: 77, b: 1, bass: 48, sleigh: true }, { m: 76, b: 1 }, { m: 76, b: 1, sleigh: true }, { m: 76, b: 0.5 }, { m: 76, b: 0.5 },
      { m: 79, b: 1, bass: 55, sleigh: true }, { m: 79, b: 1 }, { m: 77, b: 1, sleigh: true }, { m: 74, b: 1 },
      { m: 72, b: 3, bass: 48, sleigh: true, chime: true }, { m: null, b: 1 },
    ];
    const BEAT_MS = 270;
    const scheduleNext = () => {
      if (!this.musicEnabled || !this.context) return;
      const now = this.context.currentTime;
      const step = JINGLE_BELLS[this.noteIndex % JINGLE_BELLS.length];
      const durSec = (step.b * BEAT_MS) / 1000;
      if (step.m !== null) {
        const freq = 440 * 2 ** ((step.m - 69) / 12);
        // Festive layered Christmas bell & celesta chime
        this.tone(freq, now, Math.max(0.45, durSec * 1.45), 0.068, 'sine', this.music);
        this.tone(freq * 2, now, Math.max(0.28, durSec * 0.9), 0.026, 'sine', this.music);
        this.tone(freq * 3.01, now, 0.22, 0.011, 'triangle', this.music);
      }
      if (step.bass) {
        const bassFreq = 440 * 2 ** ((step.bass - 69) / 12);
        this.tone(bassFreq, now, 1.4, 0.044, 'sine', this.music);
        this.tone(bassFreq * 2, now, 0.85, 0.018, 'triangle', this.music);
      }
      if (step.sleigh) {
        // Delicate high sleigh-bell shimmer on beat accents
        this.tone(3136, now, 0.14, 0.008, 'sine', this.music);
        this.tone(3951, now + 0.012, 0.11, 0.006, 'sine', this.music);
      }
      if (step.chime) {
        this.tone(1046.5, now + 0.06, 1.3, 0.025, 'sine', this.music);
      }
      this.noteIndex += 1;
      this.musicTimer = setTimeout(scheduleNext, step.b * BEAT_MS);
    };
    scheduleNext();
  }

  tone(frequency, start, duration, volume, type = 'sine', destination = this.effects, endFrequency = null, pan = 0) {
    if (!this.context || !destination) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + Math.min(0.035, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    if (typeof this.context.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = this.context.createStereoPanner();
      panner.pan.value = clamp(pan, -0.85, 0.85);
      gain.connect(panner);
      panner.connect(destination);
    } else {
      gain.connect(destination);
    }
    oscillator.start(start);
    oscillator.stop(start + duration + 0.06);
  }

  play(kind, pan = 0) {
    if (!this.soundEnabled) return;
    this.ensure();
    if (!this.context) return;
    const now = this.context.currentTime;
    if (kind === 'scatter') {
      this.tone(180, now, 1.5, 0.11, 'sine', this.effects, 940, pan);
      this.tone(360, now + 0.08, 1.2, 0.048, 'triangle', this.effects, 1420, pan);
      [1046, 1318, 1568].forEach((f, i) => this.tone(f, now + 0.18 + i * 0.07, 0.7, 0.024, 'sine', this.effects, null, pan));
    } else if (kind === 'gather') {
      this.tone(1120, now, 1.15, 0.09, 'sine', this.effects, 175, pan);
      [523, 659, 784, 1046].forEach((frequency, i) => this.tone(frequency, now + 0.62 + i * 0.075, 0.85, 0.045, 'sine', this.effects, null, pan));
    } else if (kind === 'key') {
      this.tone(1920, now, 0.048, 0.052, 'triangle', this.effects, 2560, pan);
      this.tone(980, now + 0.032, 0.065, 0.044, 'sine', this.effects, 1260, pan);
      this.noise(now, 0.045, 0.055, 3600);
    } else if (kind === 'unlock') {
      // Padlock tumbler click-clack + shackle spring pop + crystalline unlock chord
      this.tone(440, now, 0.058, 0.095, 'triangle', this.effects, 710, pan);
      this.tone(1340, now + 0.045, 0.07, 0.072, 'sine', this.effects, 2040, pan);
      this.noise(now + 0.03, 0.08, 0.08, 4200);
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        this.tone(f, now + 0.11 + i * 0.055, 0.95, 0.052, 'sine', this.effects, null, pan);
      });
    } else if (kind === 'star' || kind === 'gift') {
      [880, 1174, 1568, 2093].forEach((frequency, i) => this.tone(frequency, now + i * 0.065, 0.9, 0.044, 'sine', this.effects, null, pan));
    } else if (kind === 'firework') {
      this.noise(now, 1.6, 0.24, 520);
      this.tone(92, now, 1.15, 0.18, 'sine', this.effects, 36, pan);
    } else if (kind === 'wind') {
      this.noise(now, 1.9, 0.13, 980);
    } else if (kind === 'pinch') {
      this.tone(980, now, 0.34, 0.055, 'sine', this.effects, 1360, pan);
    } else if (kind === 'ice') {
      [1760, 2349].forEach((f, i) => this.tone(f, now + i * 0.04, 0.5, 0.028, 'sine', this.effects, f * 0.96, pan));
    } else if (kind === 'ui') {
      this.tone(1320, now, 0.14, 0.022, 'sine', this.effects, 1568, pan);
    } else if (kind === 'slash') {
      this.noise(now, 0.22, 0.14, 2400);
      this.tone(540, now, 0.18, 0.065, 'triangle', this.effects, 175, pan);
      this.tone(1520, now + 0.02, 0.16, 0.026, 'sine', this.effects, 860, pan);
    } else if (kind === 'blaster') {
      this.tone(720, now, 0.14, 0.075, 'sawtooth', this.effects, 210, pan);
      this.noise(now, 0.1, 0.09, 1800);
    } else if (kind === 'rocket') {
      this.noise(now, 0.55, 0.2, 950);
      this.tone(160, now, 0.42, 0.12, 'sawtooth', this.effects, 68, pan);
    } else if (kind === 'hit') {
      this.tone(240, now, 0.12, 0.085, 'triangle', this.effects, 88, pan);
      this.tone(1680, now, 0.16, 0.032, 'sine', this.effects, 1180, pan);
    } else if (kind === 'equip') {
      this.tone(520, now, 0.09, 0.04, 'triangle', this.effects, 860, pan);
      this.tone(1040, now + 0.05, 0.11, 0.03, 'sine', this.effects, 1320, pan);
    } else if (kind === 'jump') {
      this.tone(240, now, 0.18, 0.048, 'sine', this.effects, 520, pan);
    } else if (kind === 'bells') {
      // sleigh bells: bright jingling clusters
      for (let k = 0; k < 9; k += 1) {
        const t0 = now + k * 0.085 + Math.random() * 0.03;
        const f = [2637, 3136, 2794, 3520][k % 4] * (0.98 + Math.random() * 0.04);
        this.tone(f, t0, 0.32, 0.018, 'sine', this.effects, f * 0.995, pan + (Math.random() - 0.5) * 0.4);
        this.tone(f * 1.5, t0 + 0.005, 0.2, 0.008, 'triangle', this.effects, null, pan);
      }
      this.noise(now, 0.7, 0.03, 7000);
    } else if (kind === 'whoosh') {
      this.noise(now, 1.4, 0.16, 1600);
      this.tone(220, now, 1.0, 0.05, 'sine', this.effects, 90, pan);
    } else if (kind === 'step') {
      this.noise(now, 0.065, 0.045, 720);
    }
  }

  noise(start, duration, volume, cutoff) {
    if (!this.context || !this.noiseBuffer) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effects);
    source.start(start);
    source.stop(start + duration + 0.05);
  }
}
