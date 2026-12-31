/**
 * PawPlay — Human "Puppet Mode" Controller (Stealth Trackpad + Serverless Phone Remote).
 * Lets a human pilot prey like a real wand toy — freezing the exact millisecond
 * a cat crouches, twitching slowly, darting away, or hiding off-screen!
 *
 * Supports:
 *  - Local single-device Stealth Corner Trackpad (built into the play stage)
 *  - 2-Device Phone-as-Remote via serverless WebRTC DataChannel (copy/paste Offer <-> Answer)
 *  - Instant same-browser BroadcastChannel fallback (great for dual-tab testing)
 */

const LOCAL_CHANNEL_NAME = 'pawplay-puppet-v1';

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const clean = str.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 === 0 ? '' : '='.repeat(4 - (clean.length % 4));
  const binary = atob(clean + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function encodeSignal(obj) {
  const json = JSON.stringify(obj);
  const raw = new TextEncoder().encode(json);
  if (typeof CompressionStream === 'function') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      writer.write(raw);
      writer.close();
      const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
      return `Z1.${toBase64Url(compressed)}`;
    } catch {
      // Fall back to uncompressed
    }
  }
  return `P1.${toBase64Url(raw)}`;
}

async function decodeSignal(code) {
  const trimmed = (code || '').trim();
  if (!trimmed) throw new Error('Empty pairing code.');
  if (trimmed.startsWith('Z1.')) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('This browser cannot decompress Z1 pairing codes.');
    }
    const bytes = fromBase64Url(trimmed.slice(3));
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    const out = await new Response(ds.readable).text();
    return JSON.parse(out);
  }
  if (trimmed.startsWith('P1.')) {
    const bytes = fromBase64Url(trimmed.slice(3));
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  // Allow raw JSON fallback
  return JSON.parse(trimmed);
}

function waitForIceGathering(pc, timeoutMs = 1800) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

function createPeerConnection() {
  if (typeof RTCPeerConnection === 'undefined') {
    throw new Error('WebRTC is not supported in this browser.');
  }
  return new RTCPeerConnection({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  });
}

export class PuppetLink {
  constructor(role = 'host', callbacks = {}) {
    this.role = role; // 'host' (tablet) | 'remote' (phone)
    this.callbacks = callbacks;
    this.pc = null;
    this.dc = null;
    this.connected = false;
    this.bc = null;

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel(LOCAL_CHANNEL_NAME);
        this.bc.onmessage = (ev) => {
          const msg = ev.data;
          if (!msg || msg.from === this.role) return;
          if (msg.type === 'hello' && this.role === 'host') {
            this.bc.postMessage({ from: 'host', type: 'welcome' });
            this._notifyStatus('connected', 'Connected (Same-Browser Tab)');
          } else if (msg.type === 'welcome' && this.role === 'remote') {
            this.connected = true;
            this._notifyStatus('connected', 'Connected (Same-Browser Tab)');
          } else if (this.callbacks.onMessage) {
            this.callbacks.onMessage(msg);
          }
        };
      } catch {
        this.bc = null;
      }
    }
  }

  _notifyStatus(state, label) {
    if (this.callbacks.onStatus) {
      this.callbacks.onStatus(state, label);
    }
  }

  pingLocalHost() {
    if (this.bc && this.role === 'remote') {
      this.bc.postMessage({ from: 'remote', type: 'hello' });
    }
  }

  _wireDataChannel(dc) {
    this.dc = dc;
    dc.onopen = () => {
      this.connected = true;
      this._notifyStatus('connected', 'Phone Remote Connected');
    };
    dc.onclose = () => {
      this.connected = false;
      this._notifyStatus('disconnected', 'Remote disconnected');
    };
    dc.onerror = () => {
      this._notifyStatus('error', 'Connection error');
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (this.callbacks.onMessage) this.callbacks.onMessage(msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  async createHostOffer() {
    this.closePeer();
    this.pc = createPeerConnection();
    this.pc.onconnectionstatechange = () => {
      if (!this.pc) return;
      if (this.pc.connectionState === 'disconnected' || this.pc.connectionState === 'failed') {
        this.connected = false;
        this._notifyStatus('disconnected', 'Remote disconnected');
      }
    };
    const dc = this.pc.createDataChannel('pawplay-puppet', { ordered: false, maxRetransmits: 0 });
    this._wireDataChannel(dc);

    const offer = await this.pc.createOffer();
    await this.pc.setLocalDescription(offer);
    await waitForIceGathering(this.pc, 1800);

    const desc = this.pc.localDescription;
    this._notifyStatus('waiting', 'Offer ready — paste on your phone');
    return encodeSignal({ t: 'o', sdp: desc.sdp });
  }

  async acceptHostAnswer(answerCode) {
    if (!this.pc) throw new Error('Generate a tablet pairing code first.');
    const payload = await decodeSignal(answerCode);
    if (!payload || payload.t !== 'a' || !payload.sdp) {
      throw new Error('That does not look like a Phone Answer code.');
    }
    await this.pc.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
    this._notifyStatus('connecting', 'Connecting to phone...');
  }

  async acceptOfferAndCreateAnswer(offerCode) {
    this.closePeer();
    const payload = await decodeSignal(offerCode);
    if (!payload || payload.t !== 'o' || !payload.sdp) {
      throw new Error('That does not look like a Tablet Pairing code.');
    }
    this.pc = createPeerConnection();
    this.pc.ondatachannel = (ev) => {
      this._wireDataChannel(ev.channel);
    };
    this.pc.onconnectionstatechange = () => {
      if (!this.pc) return;
      if (this.pc.connectionState === 'disconnected' || this.pc.connectionState === 'failed') {
        this.connected = false;
        this._notifyStatus('disconnected', 'Disconnected from tablet');
      }
    };

    await this.pc.setRemoteDescription({ type: 'offer', sdp: payload.sdp });
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await waitForIceGathering(this.pc, 1800);

    const desc = this.pc.localDescription;
    this._notifyStatus('waiting', 'Answer ready — paste back on tablet');
    return encodeSignal({ t: 'a', sdp: desc.sdp });
  }

  send(msg) {
    const packet = { ...msg, from: this.role };
    if (this.dc && this.dc.readyState === 'open') {
      try {
        this.dc.send(JSON.stringify(packet));
        return true;
      } catch {
        // Fall through
      }
    }
    if (this.bc) {
      try {
        this.bc.postMessage(packet);
        return true;
      } catch {
        // Ignore
      }
    }
    return false;
  }

  closePeer() {
    this.connected = false;
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // Ignore
      }
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // Ignore
      }
      this.pc = null;
    }
  }

  destroy() {
    this.closePeer();
    if (this.bc) {
      try {
        this.bc.close();
      } catch {
        // Ignore
      }
      this.bc = null;
    }
  }
}
