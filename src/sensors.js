/**
 * PawPlay — Hybrid Physical-Surface Sensors for "Under the Tissue Paper" Mode.
 * Detects paw pounces & paper crinkles through tissue paper, parchment paper,
 * or a thin pillowcase when capacitive glass touch is dampened:
 *  - Microphone Crinkle / Thump Sensor (adaptive noise floor via Web Audio AnalyserNode)
 *  - Accelerometer Pounce Sensor (DeviceMotionEvent vibration spike detection)
 */

const SENSITIVITY_THRESHOLDS = {
  low: { micSpike: 0.14, accelSpike: 2.8 },
  medium: { micSpike: 0.085, accelSpike: 1.65 },
  high: { micSpike: 0.048, accelSpike: 0.95 },
};

export class HybridTissueSensors {
  constructor() {
    this.micActive = false;
    this.accelActive = false;
    this.sensitivity = 'medium';
    this.onImpulse = null;

    this.micStream = null;
    this.micCtx = null;
    this.analyser = null;
    this.timeData = null;
    this.freqData = null;
    this.noiseFloor = 0.02;
    this.lastImpulseAt = 0;

    this.lastAccel = null;
    this.lastError = '';
    this._onDeviceMotion = this._onDeviceMotion.bind(this);
  }

  setSensitivity(level) {
    this.sensitivity = SENSITIVITY_THRESHOLDS[level] ? level : 'medium';
  }

  async start({ mic = false, accel = false, sensitivity = 'medium', onImpulse = null }) {
    this.setSensitivity(sensitivity);
    this.onImpulse = onImpulse;
    this.lastError = '';

    if (accel) {
      await this._startAccel();
    } else {
      this._stopAccel();
    }

    if (mic) {
      await this._startMic();
    } else {
      this._stopMic();
    }

    return {
      micActive: this.micActive,
      accelActive: this.accelActive,
      error: this.lastError,
    };
  }

  stop() {
    this._stopMic();
    this._stopAccel();
    this.onImpulse = null;
  }

  async _startMic() {
    if (this.micActive) return;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      this.lastError = 'Microphone sensor unavailable on this browser.';
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        video: false,
      });
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.35;
      source.connect(analyser);

      this.micStream = stream;
      this.micCtx = ctx;
      this.analyser = analyser;
      this.timeData = new Uint8Array(analyser.fftSize);
      this.freqData = new Uint8Array(analyser.frequencyBinCount);
      this.noiseFloor = 0.025;
      this.micActive = true;
    } catch {
      this.lastError = 'Microphone permission denied — Tissue Paper mode will still work via Touch & Motion.';
      this._stopMic();
    }
  }

  _stopMic() {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.micCtx) {
      this.micCtx.close().catch(() => {});
      this.micCtx = null;
    }
    this.analyser = null;
    this.timeData = null;
    this.freqData = null;
    this.micActive = false;
  }

  async _startAccel() {
    if (this.accelActive) return;
    if (typeof window.DeviceMotionEvent === 'undefined') return;
    try {
      if (typeof window.DeviceMotionEvent.requestPermission === 'function') {
        const res = await window.DeviceMotionEvent.requestPermission();
        if (res !== 'granted') return;
      }
      this.lastAccel = null;
      window.addEventListener('devicemotion', this._onDeviceMotion);
      this.accelActive = true;
    } catch {
      // Ignore unsupported/denied motion permission
    }
  }

  _stopAccel() {
    if (this.accelActive) {
      window.removeEventListener('devicemotion', this._onDeviceMotion);
      this.accelActive = false;
    }
    this.lastAccel = null;
  }

  _emit(type, strength) {
    const now = performance.now();
    if (now - this.lastImpulseAt < 260) return;
    this.lastImpulseAt = now;
    if (typeof this.onImpulse === 'function') {
      this.onImpulse({ type, strength: Math.max(0.2, Math.min(1, strength)) });
    }
  }

  _onDeviceMotion(ev) {
    const acc = ev.acceleration && ev.acceleration.z !== null
      ? ev.acceleration
      : ev.accelerationIncludingGravity;
    if (!acc) return;
    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;

    if (!this.lastAccel) {
      this.lastAccel = { x, y, z };
      return;
    }
    const delta = Math.hypot(x - this.lastAccel.x, y - this.lastAccel.y, z - this.lastAccel.z);
    this.lastAccel = { x, y, z };

    const cfg = SENSITIVITY_THRESHOLDS[this.sensitivity] || SENSITIVITY_THRESHOLDS.medium;
    if (delta > cfg.accelSpike) {
      this._emit('pounce', (delta - cfg.accelSpike) / (cfg.accelSpike * 2.5));
    }
  }

  update() {
    if (!this.micActive || !this.analyser || !this.timeData || !this.freqData) return;
    this.analyser.getByteTimeDomainData(this.timeData);
    this.analyser.getByteFrequencyData(this.freqData);

    // Broadband RMS + high-frequency crinkle energy (paper rustles live ~3kHz-10kHz)
    let sumSq = 0;
    for (let i = 0; i < this.timeData.length; i += 1) {
      const v = (this.timeData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);

    let hiSum = 0;
    const hiStart = Math.floor(this.freqData.length * 0.25);
    const hiEnd = Math.floor(this.freqData.length * 0.8);
    for (let i = hiStart; i < hiEnd; i += 1) {
      hiSum += this.freqData[i] / 255;
    }
    const hiAvg = hiSum / Math.max(1, hiEnd - hiStart);

    const energy = Math.max(rms, hiAvg * 0.85);
    const cfg = SENSITIVITY_THRESHOLDS[this.sensitivity] || SENSITIVITY_THRESHOLDS.medium;

    if (energy > this.noiseFloor + cfg.micSpike) {
      this._emit('crinkle', (energy - this.noiseFloor) / (cfg.micSpike * 2.4));
    }

    // Slowly track ambient noise floor so steady room noise doesn't trigger
    this.noiseFloor = this.noiseFloor * 0.96 + Math.min(energy, 0.2) * 0.04;
  }
}
