/**
 * Zero-dependency Web Audio API synthesizer + Stereo Spatial Panning +
 * Custom Recorded Cat Soundboard playback, tuned for feline hearing.
 * Cats hear well into high frequencies (45 Hz – 64 kHz) and orient rapidly
 * to directional left/right stereo cues and familiar real-world sounds.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.mode = 'full'; // 'off' | 'gentle' | 'full'
    this.soundSource = 'mix'; // 'synth' | 'mix' | 'custom'
    this.stereoEnabled = true;
    this.volume = 0.7;
    this.lastRustleAt = 0;
    this.lastAmbientAt = 0;
    this.lastCustomAt = 0;
    this.lastBuzzAt = 0;

    this.rawClips = new Map(); // id -> { id, label, data: ArrayBuffer, durationMs }
    this.decodedClips = new Map(); // id -> AudioBuffer
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this._updateGain();
      this._createNoiseBuffer();
      this._decodeAllRawClips();
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this._updateGain();
  }

  setMode(mode) {
    this.mode = mode;
    this._updateGain();
  }

  setSoundSource(source) {
    this.soundSource = source === 'synth' || source === 'custom' ? source : 'mix';
  }

  setStereoEnabled(enabled) {
    this.stereoEnabled = Boolean(enabled);
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    this._updateGain();
  }

  setCustomClipRecords(records) {
    this.rawClips.clear();
    this.decodedClips.clear();
    for (const rec of records || []) {
      if (rec && rec.id && rec.data) {
        this.rawClips.set(rec.id, rec);
      }
    }
    if (this.ctx) {
      this._decodeAllRawClips();
    }
  }

  upsertCustomClip(rec) {
    if (!rec || !rec.id || !rec.data) return;
    this.rawClips.set(rec.id, rec);
    this.decodedClips.delete(rec.id);
    if (this.ctx) {
      this._decodeSingleClip(rec);
    }
  }

  removeCustomClip(id) {
    this.rawClips.delete(id);
    this.decodedClips.delete(id);
  }

  hasCustomClips() {
    return this.rawClips.size > 0;
  }

  _decodeAllRawClips() {
    for (const rec of this.rawClips.values()) {
      this._decodeSingleClip(rec);
    }
  }

  _decodeSingleClip(rec) {
    if (!this.ctx || !rec || !rec.data) return;
    try {
      const copy = rec.data.slice(0);
      this.ctx.decodeAudioData(
        copy,
        (buffer) => {
          this.decodedClips.set(rec.id, buffer);
        },
        () => {
          // Ignore corrupt/unplayable buffer
        }
      );
    } catch {
      // Ignore decode error
    }
  }

  _updateGain() {
    if (!this.master || !this.ctx) return;
    const modeScale = this.mode === 'off' ? 0 : this.mode === 'gentle' ? 0.45 : 1.0;
    const target = this.volume * modeScale * 0.58;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
  }

  _canPlay(isAmbient = false) {
    if (this.mode === 'off') return false;
    if (isAmbient && this.mode !== 'full') return false;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return false;
    if (isAmbient) {
      const now = ctx.currentTime;
      if (now - this.lastAmbientAt < 0.85) return false;
      this.lastAmbientAt = now;
    }
    return true;
  }

  _outputForPan(pan = 0) {
    if (!this.ctx || !this.master) return this.master;
    const clamped = Math.max(-0.92, Math.min(0.92, Number(pan) || 0));
    if (this.stereoEnabled && Math.abs(clamped) > 0.02 && typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(clamped, this.ctx.currentTime);
      panner.connect(this.master);
      return panner;
    }
    return this.master;
  }

  _createNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.65);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _maybePlayCustomInstead(isAmbient = false, pan = 0, mixChance = 0.42) {
    if (this.decodedClips.size === 0) return false;
    if (this.soundSource === 'synth') return false;
    const ctx = this.ctx;
    if (!ctx) return false;
    const minGap = isAmbient ? 2.4 : 0.75;
    if (ctx.currentTime - this.lastCustomAt < minGap) {
      return this.soundSource === 'custom';
    }
    if (this.soundSource === 'custom' || Math.random() < mixChance) {
      return this.playCustomClip(null, pan, false, isAmbient ? 0.65 : 1.0);
    }
    return false;
  }

  playCustomClip(slotId = null, pan = 0, force = false, gainScale = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (!force && this.mode === 'off') return false;

    const doPlay = () => {
      let buffer = slotId ? this.decodedClips.get(slotId) : null;
      if (!buffer && !slotId && this.decodedClips.size > 0) {
        const all = Array.from(this.decodedClips.values());
        buffer = all[Math.floor(Math.random() * all.length)];
      }
      if (!buffer) return false;

      const prevMode = this.mode;
      if (force && prevMode === 'off') {
        this.master.gain.setTargetAtTime(Math.max(0.4, this.volume) * 0.6, ctx.currentTime, 0.02);
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.min(1.4, 0.95 * gainScale), ctx.currentTime);
      const out = this._outputForPan(pan);
      src.connect(g);
      g.connect(out);
      src.start(ctx.currentTime);
      this.lastCustomAt = ctx.currentTime;

      if (force && prevMode === 'off') {
        setTimeout(() => this._updateGain(), Math.min(4500, Math.ceil(buffer.duration * 1000) + 150));
      }
      return true;
    };

    if (ctx.state === 'suspended') {
      if (force) {
        ctx.resume().then(doPlay).catch(() => {});
        return true;
      }
      return false;
    }
    return doPlay();
  }

  playSqueak(isAmbient = false, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.35)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc2.type = 'triangle';

    const base = isAmbient ? 3100 + Math.random() * 700 : 2850 + Math.random() * 550;
    const peak = base + 1900 + Math.random() * 600;
    const dur = isAmbient ? 0.075 : 0.11;

    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(peak, t + dur * 0.32);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, t + dur);

    osc2.frequency.setValueAtTime(base * 1.5, t);
    osc2.frequency.exponentialRampToValueAtTime(peak * 1.35, t + dur * 0.3);
    osc2.frequency.exponentialRampToValueAtTime(base * 1.2, t + dur);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18, t);

    const amp = isAmbient ? 0.22 : 0.42;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.015);

    osc.connect(gain);
    osc2.connect(subGain);
    subGain.connect(gain);
    gain.connect(out);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.02);
    osc2.stop(t + dur + 0.02);
  }

  playRustle(isAmbient = true, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.28)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (t - this.lastRustleAt < 0.38) return;
    this.lastRustleAt = t;
    if (!this.noiseBuffer) return;
    const out = this._outputForPan(pan);

    const bursts = isAmbient ? 2 : 3;
    for (let i = 0; i < bursts; i += 1) {
      const start = t + i * (0.045 + Math.random() * 0.025);
      const dur = 0.04 + Math.random() * 0.03;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3400 + Math.random() * 3200, start);
      filter.Q.setValueAtTime(2.6, start);

      const gain = ctx.createGain();
      const amp = isAmbient ? 0.22 : 0.34;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(amp, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);

      src.start(start, Math.random() * 0.35, dur + 0.01);
      src.stop(start + dur + 0.02);
    }
  }

  playChirp(isAmbient = false, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.38)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);
    const notes = isAmbient ? 2 : 3;

    for (let i = 0; i < notes; i += 1) {
      const start = t + i * 0.075;
      const dur = 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      const f0 = 3300 + i * 280 + Math.random() * 350;
      const f1 = f0 + 1100 + Math.random() * 400;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.15, start + dur);

      const amp = isAmbient ? 0.16 : 0.28;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(amp, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.01);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    }
  }

  playFlyBuzz(isAmbient = false, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.25)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (t - this.lastBuzzAt < 0.22) return;
    this.lastBuzzAt = t;
    const out = this._outputForPan(pan);

    const dur = isAmbient ? 0.14 + Math.random() * 0.1 : 0.22;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const baseFreq = 185 + Math.random() * 45;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.linearRampToValueAtTime(baseFreq * (0.94 + Math.random() * 0.16), t + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(28 + Math.random() * 14, t);
    lfoGain.gain.setValueAtTime(22, t);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150 + Math.random() * 500, t);
    filter.Q.setValueAtTime(2.2, t);

    const amp = isAmbient ? 0.14 : 0.24;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  playStringWhip(pan = 0) {
    if (!this._canPlay(false)) return;
    if (this._maybePlayCustomInstead(false, pan, 0.3)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (!this.noiseBuffer) return;
    const out = this._outputForPan(pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, t);
    filter.frequency.exponentialRampToValueAtTime(3400, t + 0.09);
    filter.Q.setValueAtTime(2.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t, 0.06, 0.15);
    src.stop(t + 0.16);
  }

  playBirdChatter(isAmbient = false, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.35)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);
    const syllables = isAmbient ? 3 : 4;

    for (let i = 0; i < syllables; i += 1) {
      const start = t + i * (0.068 + Math.random() * 0.02);
      const dur = 0.052;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const f0 = 3600 + Math.random() * 900;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.38, start + dur * 0.35);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.84, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(isAmbient ? 0.18 : 0.3, start + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.01);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.018);
    }
  }

  playSquirrelChatter(isAmbient = false, pan = 0) {
    if (!this._canPlay(isAmbient)) return;
    if (this._maybePlayCustomInstead(isAmbient, pan, 0.35)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);
    const barks = isAmbient ? 3 : 4;

    for (let i = 0; i < barks; i += 1) {
      const start = t + i * 0.085;
      const dur = 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const f0 = 1250 + Math.random() * 250;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.65, start + 0.018);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.7, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(isAmbient ? 0.17 : 0.28, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + dur + 0.012);
    }
  }

  playSunShimmer(pan = 0) {
    if (!this._canPlay(false)) return;
    if (this._maybePlayCustomInstead(false, pan, 0.25)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);
    [2200, 3300, 4400].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + idx * 0.025 + 0.14);
      g.gain.setValueAtTime(0.0001, t + idx * 0.025);
      g.gain.linearRampToValueAtTime(0.11 / (idx + 1), t + idx * 0.025 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.025 + 0.18);
      osc.connect(g);
      g.connect(out);
      osc.start(t + idx * 0.025);
      osc.stop(t + idx * 0.025 + 0.2);
    });
  }

  playWaterPlop(big = false, pan = 0) {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f0 = big ? 360 + Math.random() * 80 : 480 + Math.random() * 140;
    const f1 = big ? f0 * 2.5 : f0 * 2.1;
    const dur = big ? 0.14 : 0.095;

    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(big ? 0.36 : 0.18, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.01);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    if (big && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, t);
      filter.Q.setValueAtTime(1.1, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.22, t + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(out);
      src.start(t, 0.05, 0.18);
      src.stop(t + 0.19);
    }
  }

  playLaserChime(pan = 0) {
    if (!this._canPlay(false)) return;
    if (this._maybePlayCustomInstead(false, pan, 0.35)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const freqs = [1840, 3680];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.12);

      const amp = idx === 0 ? 0.22 : 0.14;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playFeatherWhoosh(pan = 0) {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(4200, t + 0.12);
      filter.Q.setValueAtTime(2.0, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      src.start(t, 0.1, 0.2);
      src.stop(t + 0.22);
    }
    this.playChirp(false, pan);
  }

  playBoop(pan = 0) {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (this._lastBoopAt && t - this._lastBoopAt < 0.12) return;
    this._lastBoopAt = t;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f0 = 900 + Math.random() * 280;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.65, t + 0.045);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  playBubblePop(pan = 0) {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const f0 = 380 + Math.random() * 140;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 3.8, t + 0.055);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.068);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  playSquish(pan = 0) {
    if (!this._canPlay(false)) return;
    if (this._maybePlayCustomInstead(false, pan, 0.35)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const f0 = 1400 + Math.random() * 400;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, t + 0.045);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + 0.11);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playTwang(pan = 0) {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const out = this._outputForPan(pan);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const f0 = 560 + Math.random() * 160;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.95, t + 0.16);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  playFabricRustle(pan = 0) {
    if (!this._canPlay(false)) return;
    if (this._maybePlayCustomInstead(false, pan, 0.3)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    if (!this.noiseBuffer) return;
    const out = this._outputForPan(pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1250 + Math.random() * 600, t);
    filter.Q.setValueAtTime(1.4, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t, Math.random() * 0.25, 0.16);
    src.stop(t + 0.17);
  }

  playCallCats(pan = 0) {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) return;

    // If user has custom clips and soundSource isn't synth-only, play one of their recorded sounds!
    if (this.soundSource !== 'synth' && this.decodedClips.size > 0) {
      this.playCustomClip(null, pan, true, 1.1);
      if (this.soundSource === 'custom') return;
    }

    const prevMode = this.mode;
    if (prevMode === 'off') {
      this.master.gain.setTargetAtTime(Math.max(0.35, this.volume) * 0.5, ctx.currentTime, 0.02);
    }
    const doSequence = () => {
      const t = ctx.currentTime;
      const out = this._outputForPan(pan);
      if (this.noiseBuffer) {
        for (let i = 0; i < 3; i += 1) {
          const st = t + i * 0.06;
          const src = ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const f = ctx.createBiquadFilter();
          f.type = 'bandpass';
          f.frequency.setValueAtTime(4200 + i * 650, st);
          f.Q.setValueAtTime(2.4, st);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, st);
          g.gain.linearRampToValueAtTime(0.32, st + 0.01);
          g.gain.exponentialRampToValueAtTime(0.0001, st + 0.055);
          src.connect(f);
          f.connect(g);
          g.connect(out);
          src.start(st, i * 0.08, 0.07);
          src.stop(st + 0.08);
        }
      }
      [0.24, 0.34, 0.44].forEach((offset, idx) => {
        const st = t + offset;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(3400 + idx * 350, st);
        osc.frequency.exponentialRampToValueAtTime(4900 + idx * 250, st + 0.045);
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.28, st + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, st + 0.075);
        osc.connect(g);
        g.connect(out);
        osc.start(st);
        osc.stop(st + 0.085);
      });
      const st = t + 0.62;
      const sq = ctx.createOscillator();
      const sg = ctx.createGain();
      sq.type = 'sine';
      sq.frequency.setValueAtTime(2900, st);
      sq.frequency.exponentialRampToValueAtTime(5100, st + 0.05);
      sq.frequency.exponentialRampToValueAtTime(3100, st + 0.13);
      sg.gain.setValueAtTime(0.0001, st);
      sg.gain.linearRampToValueAtTime(0.32, st + 0.012);
      sg.gain.exponentialRampToValueAtTime(0.0001, st + 0.145);
      sq.connect(sg);
      sg.connect(out);
      sq.start(st);
      sq.stop(st + 0.16);

      if (prevMode === 'off') {
        setTimeout(() => this._updateGain(), 900);
      }
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(doSequence).catch(() => {});
    } else {
      doSequence();
    }
  }

  playWindDownChime() {
    if (!this._canPlay(false)) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const start = t + i * 0.16;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.15);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  }
}
