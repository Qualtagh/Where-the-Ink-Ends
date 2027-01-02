// The public broker of PeerJS: it only passes the first few messages between two browsers, until they can talk to each other directly.
const ADDRESS = 'wss://0.peerjs.com/peerjs';
const KEY = 'peerjs';
const CLIENT_VERSION = '1.5.4';
const HEARTBEAT_MS = 5000;
const OPENING_MS = 10_000;

export const SIGNAL = Object.freeze({ OFFER: 'OFFER', ANSWER: 'ANSWER', EXPIRE: 'EXPIRE' });

// The broker hangs up on whoever sends an offer or an answer in any other form than that of the PeerJS client.
const DATA = 'data';
const OFFERED = Object.freeze({ reliable: true, serialization: 'json' });

// Whoever gives the same token gets the same id again, even before the broker has noticed that they were gone.
export function openBroker({ id, token, hear, close = () => {} }) {
  const query = new URLSearchParams({ key: KEY, id, token, version: CLIENT_VERSION });
  const socket = new WebSocket(`${ADDRESS}?${query}`);
  const heartbeat = setInterval(() => send({ type: 'HEARTBEAT' }), HEARTBEAT_MS);
  const send = (message) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  };
  let isIdTaken = false;
  const opened = new Promise((resolve, reject) => {
    const giveUp = setTimeout(() => socket.close(), OPENING_MS);
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === 'OPEN') {
        clearTimeout(giveUp);
        resolve();
      } else if (message.type === 'ID-TAKEN') {
        isIdTaken = true;
        socket.close();
      } else if (Object.values(SIGNAL).includes(message.type)) hear(message);
    });
    socket.addEventListener('close', () => {
      clearTimeout(giveUp);
      clearInterval(heartbeat);
      reject(new Error('The broker cannot be reached.'));
      close({ isIdTaken });
    });
  });
  // Whoever does not wait for the opening hears of the closing anyway.
  opened.catch(() => {});
  return {
    opened,
    offer(dst, description) {
      const connectionId = `dc_${crypto.randomUUID()}`;
      send({ type: SIGNAL.OFFER, dst, payload: { sdp: description, type: DATA, connectionId, label: connectionId, ...OFFERED } });
    },
    answer({ src, payload: { connectionId } }, description) {
      send({ type: SIGNAL.ANSWER, dst: src, payload: { sdp: description, type: DATA, connectionId } });
    },
    close: () => socket.close(),
  };
}
