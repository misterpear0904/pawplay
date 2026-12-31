/**
 * PawPlay — Custom "Kryptonite" Cat Sound Recorder & IndexedDB Storage.
 * Lets humans record up to 4 short clips (treat bag shake, kibble rattle,
 * crinkle wrapper, pspsps/trill) stored locally on-device for offline PWA use.
 */

const DB_NAME = 'pawplay_custom_sounds_v1';
const STORE_NAME = 'clips';

export const DEFAULT_SOUND_SLOTS = [
  { id: 'slot1', defaultLabel: 'Treat Bag Crinkle', hint: 'Shake a treat pouch near the mic' },
  { id: 'slot2', defaultLabel: 'Kibble Rattle', hint: 'Swirl dry kibble in a bowl or cup' },
  { id: 'slot3', defaultLabel: 'Pspsps / Call', hint: 'Your voice, kissy noise, or cat trill' },
  { id: 'slot4', defaultLabel: 'Wrapper / Bird', hint: 'Crinkle foil, feather bell, or bird sound' },
];

function openDb() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open sound database'));
  });
}

export async function loadSavedClips() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveClipRecord(record) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteClipRecord(id) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore
  }
}

export class SoundboardRecorder {
  constructor() {
    this.mediaRecorder = null;
    this.stream = null;
    this.chunks = [];
    this.activeSlotId = null;
    this.stopTimer = null;
  }

  isSupported() {
    return Boolean(
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof window.MediaRecorder !== 'undefined'
    );
  }

  async startRecording(slotId, label, maxDurationMs = 4000, onAutoStop = null) {
    if (!this.isSupported()) {
      throw new Error('Microphone recording is not supported in this browser.');
    }
    this.cancel();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true,
      },
    });
    this.stream = stream;
    this.chunks = [];
    this.activeSlotId = slotId;

    const mimeCandidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ];
    let mimeType = '';
    if (typeof MediaRecorder.isTypeSupported === 'function') {
      mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    }

    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    this.mediaRecorder = recorder;

    return new Promise((resolve, reject) => {
      let finished = false;
      const startedAt = performance.now();

      const cleanupStream = () => {
        if (this.stopTimer) {
          clearTimeout(this.stopTimer);
          this.stopTimer = null;
        }
        if (this.stream) {
          this.stream.getTracks().forEach((t) => t.stop());
          this.stream = null;
        }
        this.mediaRecorder = null;
        this.activeSlotId = null;
      };

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
      };

      recorder.onerror = (ev) => {
        if (finished) return;
        finished = true;
        cleanupStream();
        reject(ev.error || new Error('Recording failed'));
      };

      recorder.onstop = async () => {
        if (finished) return;
        finished = true;
        const elapsedMs = Math.max(200, Math.round(performance.now() - startedAt));
        const blob = new Blob(this.chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
        cleanupStream();
        try {
          const arrayBuffer = await blob.arrayBuffer();
          const record = {
            id: slotId,
            label: label || 'Custom Sound',
            mimeType: blob.type,
            durationMs: elapsedMs,
            data: arrayBuffer,
            updatedAt: Date.now(),
          };
          await saveClipRecord(record);
          if (typeof onAutoStop === 'function') onAutoStop(record);
          resolve(record);
        } catch (err) {
          reject(err);
        }
      };

      recorder.start();
      this.stopTimer = setTimeout(() => {
        this.stop();
      }, maxDurationMs);
    });
  }

  stop() {
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore
      }
    }
  }

  cancel() {
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (this.mediaRecorder) {
      this.mediaRecorder.onstop = null;
      this.mediaRecorder.onerror = null;
      if (this.mediaRecorder.state !== 'inactive') {
        try {
          this.mediaRecorder.stop();
        } catch {
          // Ignore
        }
      }
      this.mediaRecorder = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.activeSlotId = null;
    this.chunks = [];
  }
}
