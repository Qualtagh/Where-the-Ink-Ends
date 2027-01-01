const ICE = Object.freeze({ iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] });
const GATHERING_MS = 2500;
const OPENING_MS = 12_000;
const CLOSING_MS = 1000;
// What every browser can take at once, even when each letter needs three bytes.
const CHUNK = 16_000;
const LAST = '.';
const MORE = '+';
const BUSY_BYTES = 200_000;
const LONGEST_MESSAGE = 20_000_000;

// Calls another browser. The signal carries the offer there and gives the answer.
export async function callThrough(signal) {
  const peer = new RTCPeerConnection(ICE);
  const channel = peer.createDataChannel('game');
  try {
    await peer.setLocalDescription();
    await gatherRoutes(peer);
    await peer.setRemoteDescription(await signal(peer.localDescription));
    await opening(channel);
    return createLink(peer, channel);
  } catch (error) {
    peer.close();
    throw error;
  }
}

export async function answerCall(offer, signal) {
  const peer = new RTCPeerConnection(ICE);
  try {
    const arrived = new Promise((resolve) => { peer.addEventListener('datachannel', ({ channel }) => resolve(channel)); });
    await peer.setRemoteDescription(offer);
    await peer.setLocalDescription();
    await gatherRoutes(peer);
    signal(peer.localDescription);
    const channel = await within(OPENING_MS, arrived);
    await opening(channel);
    return createLink(peer, channel);
  } catch (error) {
    peer.close();
    throw error;
  }
}

function createLink(peer, channel) {
  let received = '';
  let isClosed = false;
  let early = [];
  const link = {
    hear: (message) => early.push(message),
    lose: () => {},
    send(message) {
      if (channel.readyState !== 'open') return;
      const text = JSON.stringify(message);
      for (let from = 0; from < text.length; from += CHUNK) channel.send((from + CHUNK < text.length ? MORE : LAST) + text.slice(from, from + CHUNK));
    },
    isBusy: () => channel.bufferedAmount > BUSY_BYTES,
    listen({ hear, lose }) {
      Object.assign(link, { hear, lose });
      const waited = early;
      early = [];
      waited.forEach(hear);
      if (isClosed) lose();
    },
    close() {
      channel.close();
      // What was sent last still has to get through.
      setTimeout(() => peer.close(), CLOSING_MS);
      end();
    },
  };
  const end = () => {
    if (isClosed) return;
    isClosed = true;
    link.lose();
  };
  channel.addEventListener('message', ({ data }) => {
    received += data.slice(1);
    if (received.length > LONGEST_MESSAGE) link.close();
    if (data[0] !== LAST) return;
    const text = received;
    received = '';
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      link.close();
      return;
    }
    if (!isClosed) link.hear(message);
  });
  channel.addEventListener('close', () => {
    peer.close();
    end();
  });
  peer.addEventListener('connectionstatechange', () => {
    if (peer.connectionState === 'failed') link.close();
  });
  return link;
}

// The routes are sent together with the offer, so the slowest of them are not waited for.
function gatherRoutes(peer) {
  return new Promise((resolve) => {
    setTimeout(resolve, GATHERING_MS);
    const check = () => { if (peer.iceGatheringState === 'complete') resolve(); };
    peer.addEventListener('icegatheringstatechange', check);
    check();
  });
}

function opening(channel) {
  return within(OPENING_MS, new Promise((resolve, reject) => {
    if (channel.readyState === 'open') resolve();
    channel.addEventListener('open', resolve);
    channel.addEventListener('close', reject);
  }));
}

function within(ms, promise) {
  return Promise.race([promise, new Promise((_, reject) => { setTimeout(() => reject(new Error('It took too long.')), ms); })]);
}
