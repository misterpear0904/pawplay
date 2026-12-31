/**
 * PawPlay — Local On-Device Front-Camera Motion & AR Mirror Module.
 * Uses lightweight 48x36 frame-differencing (100% private, stays in RAM) to:
 *  1) Detect hovering paws/noses above the glass before touch ("Hover Flinch")
 *  2) Freeze/hide prey when the cat stalks or lunges ("Red Light / Green Light")
 *  3) Render a mirrored live room/paw reflection behind the prey ("AR Mirror")
 */

const SAMPLE_W = 48;
const SAMPLE_H = 36;

const SENSITIVITY_CONFIG = {
  low: { pixelDelta: 34, hoverThreshold: 0.11, stalkThreshold: 0.085 },
  medium: { pixelDelta: 24, hoverThreshold: 0.065, stalkThreshold: 0.05 },
  high: { pixelDelta: 17, hoverThreshold: 0.038, stalkThreshold: 0.028 },
};

export class CameraMotionSensor {
  constructor() {
    this.stream = null;
    this.video = null;
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = SAMPLE_W;
    this.offscreen.height = SAMPLE_H;
    this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true });
    this.prevLuma = null;

    this.active = false;
    this.mode = 'off'; // 'off' | 'hover' | 'redlight' | 'mirror'
    this.sensitivity = 'medium';
    this.lastSampleAt = 0;
    this.lastError = '';

    this.motionLevel = 0; // 0..1 smoothed
    this.rawMotion = 0;
    this.motionNormX = 0.5; // mirrored 0..1
    this.motionNormY = 0.5; // 0..1
    this.isHovering = false;
    this.isStalking = false;
    this.hoverCooldown = 0;
    this.lastHoverAt = 0;
  }

  isSupported() {
    return Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');
  }

  setSensitivity(level) {
    this.sensitivity = SENSITIVITY_CONFIG[level] ? level : 'medium';
  }

  async start(mode, sensitivity = 'medium') {
    this.mode = mode;
    this.setSensitivity(sensitivity);
    if (mode === 'off') {
      this.stop();
      return { ok: true };
    }
    if (!this.isSupported()) {
      this.lastError = 'Front camera is not supported on this browser.';
      this.active = false;
      return { ok: false, error: this.lastError };
    }
    if (this.active && this.stream && this.video) {
      return { ok: true };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: mode === 'mirror' ? 640 : 320 },
          height: { ideal: mode === 'mirror' ? 480 : 240 },
        },
        audio: false,
      });
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      video.setAttribute('playsinline', '');
      await video.play();

      this.stream = stream;
      this.video = video;
      this.prevLuma = null;
      this.active = true;
      this.lastError = '';
      return { ok: true };
    } catch (err) {
      this.stop();
      this.lastError = err && err.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in browser settings to enable Hover/AR mode.'
        : 'Could not access front camera on this device.';
      return { ok: false, error: this.lastError };
    }
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) {
      try {
        this.video.pause();
        this.video.srcObject = null;
      } catch {
        // Ignore
      }
      this.video = null;
    }
    this.prevLuma = null;
    this.active = false;
    this.motionLevel = 0;
    this.rawMotion = 0;
    this.isHovering = false;
    this.isStalking = false;
  }

  update(nowMs) {
    if (!this.active || !this.video || this.video.readyState < 2 || !this.offCtx) {
      this.motionLevel *= 0.9;
      this.isHovering = false;
      this.isStalking = false;
      return null;
    }

    // Sample at ~12 Hz to keep battery/CPU super light
    if (nowMs - this.lastSampleAt < 80) {
      return null;
    }
    this.lastSampleAt = nowMs;

    this.offCtx.drawImage(this.video, 0, 0, SAMPLE_W, SAMPLE_H);
    const frame = this.offCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
    const totalPixels = SAMPLE_W * SAMPLE_H;
    const luma = new Uint8Array(totalPixels);
    for (let i = 0, p = 0; i < frame.length; i += 4, p += 1) {
      luma[p] = (frame[i] * 77 + frame[i + 1] * 150 + frame[i + 2] * 29) >> 8;
    }

    if (!this.prevLuma) {
      this.prevLuma = luma;
      return null;
    }

    const cfg = SENSITIVITY_CONFIG[this.sensitivity] || SENSITIVITY_CONFIG.medium;
    let changed = 0;
    let sumX = 0;
    let sumY = 0;

    for (let y = 0; y < SAMPLE_H; y += 1) {
      const row = y * SAMPLE_W;
      for (let x = 0; x < SAMPLE_W; x += 1) {
        const idx = row + x;
        const diff = Math.abs(luma[idx] - this.prevLuma[idx]);
        if (diff > cfg.pixelDelta) {
          changed += 1;
          sumX += x;
          sumY += y;
        }
      }
    }
    this.prevLuma = luma;

    const ratio = changed / totalPixels;
    this.rawMotion = ratio;
    this.motionLevel = this.motionLevel * 0.55 + Math.min(1, ratio * 4.5) * 0.45;

    let hoverEvent = null;
    if (changed > 10) {
      // Mirror horizontally for front-facing camera
      this.motionNormX = 1 - (sumX / changed) / SAMPLE_W;
      this.motionNormY = (sumY / changed) / SAMPLE_H;
    }

    this.isHovering = ratio >= cfg.hoverThreshold;
    this.isStalking = ratio >= cfg.stalkThreshold;

    if (this.isHovering && nowMs - this.lastHoverAt > 420) {
      this.lastHoverAt = nowMs;
      hoverEvent = {
        normX: this.motionNormX,
        normY: this.motionNormY,
        strength: Math.min(1, ratio / (cfg.hoverThreshold * 2.2)),
      };
    }

    return hoverEvent;
  }

  drawMirrorBackdrop(ctx, width, height, dimAlpha = 0.16) {
    if (!this.active || !this.video || this.video.readyState < 2) return false;
    const vw = this.video.videoWidth || 640;
    const vh = this.video.videoHeight || 480;
    const scale = Math.max(width / vw, height / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (width - dw) * 0.5;
    const dy = (height - dh) * 0.5;

    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(this.video, dx, dy, dw, dh);
    ctx.restore();

    if (dimAlpha > 0) {
      ctx.fillStyle = `rgba(10, 14, 20, ${dimAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }
    return true;
  }
}
