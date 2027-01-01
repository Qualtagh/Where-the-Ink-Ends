import { createFeed } from '../../shared/feed.js';
import { soundCommands } from '../../shared/guest-commands.js';
import { createSurvey } from '../../shared/live.js';
import { enter, leave, profileFacts } from '../../shared/players.js';
import { soundProfile } from '../../shared/profile.js';
import { DIALECT, FAILURE, MESSAGE } from './protocol.js';

const TELL_EVERY = 0.05;
const STOPS_AFTER = 1.5;
const LOST_AFTER = 10;
const STANDING = Object.freeze({ moveX: 0, moveY: 0, attack: false, second: false });

// Everyone who plays along in the world of this browser. The world may be changed for another one while they stay.
export function createHosting({ hostProfileId, left = () => {} }) {
  const guests = new Set();
  let world = null;
  let survey = null;
  let sinceTold = 0;

  const refuse = (guest, reason) => {
    guest.link.send({ type: MESSAGE.REFUSED, reason });
    dismiss(guest);
    guest.link.close();
  };
  const dismiss = (guest) => {
    if (!guests.delete(guest) || !guest.player) return;
    leave(world, guest.player);
    left();
  };
  const bringIn = (guest) => {
    guest.player = enter(world, guest.profile);
    if (!guest.player) {
      refuse(guest, FAILURE.FULL);
      return;
    }
    guest.commands = [];
    guest.feed = createFeed(world, guest.player, survey);
    guest.link.send({ type: MESSAGE.WORLD, slot: guest.player.slot, text: guest.feed.wholeWorld(), news: guest.feed.takeNews() });
  };
  const welcome = (guest, { dialect, profile }) => {
    if (guest.player) return;
    if (dialect !== DIALECT) {
      refuse(guest, FAILURE.OTHER_VERSION);
      return;
    }
    guest.profile = soundProfile(profile);
    if (!guest.profile || guest.profile.id === hostProfileId) {
      refuse(guest, guest.profile ? FAILURE.SAME_PROFILE : FAILURE.BAD_PROFILE);
      return;
    }
    const before = [...guests].find((other) => other.player && other.profile.id === guest.profile.id);
    if (before) refuse(before, FAILURE.REPLACED);
    bringIn(guest);
  };

  return {
    admit(link) {
      const guest = { link, profile: null, player: null, feed: null, commands: [], quiet: 0 };
      guests.add(guest);
      link.listen({
        hear(message) {
          guest.quiet = 0;
          if (message?.type === MESSAGE.HELLO) welcome(guest, message);
          else if (message?.type === MESSAGE.COMMANDS && guest.player) guest.commands.push(...soundCommands(message.commands, guest.player));
        },
        lose: () => dismiss(guest),
      });
    },
    moveTo(next) {
      world = next;
      survey = createSurvey(world);
      for (const guest of [...guests]) {
        if (!guest.player) continue;
        Object.assign(guest.profile, profileFacts(guest.player));
        guest.player = null;
        bringIn(guest);
      }
    },
    hasGuests: () => [...guests].some(({ player }) => player !== null),
    takeCommands() {
      return [...guests].filter(({ player }) => player).flatMap((guest) => {
        const { player, commands } = guest;
        guest.commands = [];
        return commands.map((command) => ({ player, command }));
      });
    },
    tell(seconds, events) {
      sinceTold += seconds;
      const isTime = sinceTold >= TELL_EVERY;
      if (isTime) {
        sinceTold = 0;
        if (this.hasGuests()) survey.look();
      }
      for (const guest of [...guests]) {
        guest.quiet += seconds;
        if (guest.quiet > LOST_AFTER) guest.link.close();
        else if (guest.player) {
          if (guest.quiet > STOPS_AFTER) Object.assign(guest.player.steering, STANDING);
          guest.feed.note(events);
          if (isTime && !guest.link.isBusy()) guest.link.send({ type: MESSAGE.UPDATE, news: guest.feed.takeNews() });
        }
      }
    },
    sendAway() {
      for (const guest of [...guests]) refuse(guest, FAILURE.CLOSED);
    },
  };
}
