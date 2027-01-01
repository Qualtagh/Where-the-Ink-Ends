import { DIALECT, FAILURE, failure, MESSAGE } from './protocol.js';

const LOST_AFTER = 8;
const WELCOME_MS = 15_000;
const RETRY_MS = 1500;
const HOPELESS = new Set([FAILURE.FULL, FAILURE.SAME_PROFILE, FAILURE.OTHER_VERSION, FAILURE.BAD_PROFILE, FAILURE.REPLACED, FAILURE.CLOSED]);

// Keeps a guest in the game of a host, and comes back by itself after a lost connection.
// The first connection is the caller's to wait for and to try again.
export function createJoining({ dial, readProfile }) {
  let link = null;
  let isOver = false;
  let quiet = 0;
  let listener = null;
  let waiting = [];

  const tell = (what, value) => {
    if (listener) listener[what](value);
    else waiting.push([what, value]);
  };
  const enter = async () => {
    const opened = await dial();
    return new Promise((resolve, reject) => {
      const giveUp = setTimeout(() => opened.close(), WELCOME_MS);
      const hearing = {
        [MESSAGE.WORLD](world) {
          clearTimeout(giveUp);
          link = opened;
          tell('world', world);
          resolve();
        },
        [MESSAGE.UPDATE]: ({ news }) => tell('news', news),
        [MESSAGE.REFUSED]({ reason }) {
          const wasIn = link === opened;
          link = null;
          reject(failure(reason));
          opened.close();
          if (wasIn) end(reason);
        },
      };
      opened.listen({
        hear(message) {
          quiet = 0;
          if (!isOver) hearing[message.type]?.(message);
        },
        lose() {
          clearTimeout(giveUp);
          reject(failure(FAILURE.NO_ROUTE));
          if (link !== opened) return;
          link = null;
          if (isOver) return;
          tell('lost');
          comeBack();
        },
      });
      if (isOver) opened.close();
      else opened.send({ type: MESSAGE.HELLO, dialect: DIALECT, profile: readProfile() });
    });
  };
  const comeBack = async () => {
    while (!isOver) {
      try {
        await enter();
        return;
      } catch ({ code }) {
        if (HOPELESS.has(code)) end(code);
      }
      await new Promise((resolve) => { setTimeout(resolve, RETRY_MS); });
    }
  };
  const end = (reason) => {
    if (isOver) return;
    isOver = true;
    tell('over', reason);
  };

  return {
    enter,
    listen(created) {
      listener = created;
      const early = waiting;
      waiting = [];
      for (const [what, value] of early) listener[what](value);
    },
    send: (commands) => link?.send({ type: MESSAGE.COMMANDS, commands }),
    update(seconds) {
      if (!link) return;
      quiet += seconds;
      if (quiet > LOST_AFTER) link.close();
    },
    leave() {
      isOver = true;
      link?.close();
    },
  };
}
