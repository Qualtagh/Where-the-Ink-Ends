import { openBroker, SIGNAL } from './broker.js';
import { createCode } from './game-code.js';
import { answerCall, callThrough } from './link.js';
import { FAILURE, failure } from './protocol.js';

const PEER = 'where-the-ink-ends-';
const ANSWER_MS = 15_000;
const FIRST_RETRY_MS = 1000;
const LONGEST_RETRY_MS = 20_000;

// Lets guests in by the code of the game. Without the broker no one new can come, but those who are here stay.
export function openDoor({ code, token, admit, tell }) {
  let broker = null;
  let isShut = false;
  let retryMs = FIRST_RETRY_MS;
  let retry = null;
  const answer = async ({ src, payload }) => {
    try {
      const link = await answerCall(payload, (description) => broker.send(SIGNAL.ANSWER, src, description));
      if (isShut) link.close();
      else admit(link);
    } catch (error) {
      console.warn('A guest could not be reached.', error);
    }
  };
  const open = async () => {
    broker = openBroker({
      id: PEER + code, token,
      hear: (message) => { if (message.type === SIGNAL.OFFER) answer(message); },
      close({ isIdTaken }) {
        if (isShut) return;
        if (isIdTaken) code = createCode();
        tell({ code, isOpen: false });
        retry = setTimeout(open, retryMs);
        retryMs = Math.min(LONGEST_RETRY_MS, retryMs * 2);
      },
    });
    try {
      await broker.opened;
    } catch {
      return;
    }
    retryMs = FIRST_RETRY_MS;
    tell({ code, isOpen: true });
  };
  open();
  return {
    shut() {
      isShut = true;
      clearTimeout(retry);
      broker.close();
    },
  };
}

export async function knock(code) {
  const host = PEER + code;
  let settle;
  const answered = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  answered.catch(() => {});
  const broker = openBroker({
    id: PEER + crypto.randomUUID(), token: crypto.randomUUID(),
    hear({ type, src, payload }) {
      if (type === SIGNAL.ANSWER && src === host) settle.resolve(payload);
      if (type === SIGNAL.EXPIRE) settle.reject(failure(FAILURE.NO_GAME));
    },
    close: () => settle.reject(failure(FAILURE.NO_BROKER)),
  });
  try {
    await broker.opened.catch(() => { throw failure(FAILURE.NO_BROKER); });
    return await callThrough((description) => {
      broker.send(SIGNAL.OFFER, host, description);
      setTimeout(() => settle.reject(failure(FAILURE.NO_GAME)), ANSWER_MS);
      return answered;
    });
  } catch (error) {
    throw Object.values(FAILURE).includes(error?.code) ? error : failure(FAILURE.NO_ROUTE);
  } finally {
    broker.close();
  }
}
