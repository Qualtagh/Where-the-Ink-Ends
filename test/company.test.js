import assert from 'node:assert/strict';
import test from 'node:test';
import { createCommandPost } from '../src/client/net/command-post.js';
import { createHosting } from '../src/client/net/hosting.js';
import { createJoining } from '../src/client/net/joining.js';
import { FAILURE } from '../src/client/net/protocol.js';
import { codeInvited, createCode, inviteTo, properCode } from '../src/client/net/game-code.js';
import { COMMAND } from '../src/shared/commands.js';
import { enter, MOST_PLAYERS } from '../src/shared/players.js';
import { createProfile } from '../src/shared/profile.js';
import { createWorld } from '../src/shared/simulation.js';
import { openMap, steer } from './field.js';

// Two ends of a connection, without a network between them.
function linkPair() {
  const end = () => ({
    hear: () => {}, lose: () => {}, isClosed: false, isBusy: () => false,
    listen(listeners) { Object.assign(this, listeners); },
    send(message) { if (!this.isClosed) this.other.hear(JSON.parse(JSON.stringify(message))); },
    close() {
      for (const side of [this, this.other]) {
        if (side.isClosed) continue;
        side.isClosed = true;
        side.lose();
      }
    },
  });
  const [host, guest] = [end(), end()];
  host.other = guest;
  guest.other = host;
  return { host, guest };
}

function openGame() {
  const world = createWorld(openMap());
  const left = [];
  const hosting = createHosting({ hostProfileId: world.host.profileId, left: () => left.push(true) });
  hosting.moveTo(world);
  const join = async (profile = createProfile({ name: 'Mara' })) => {
    const heard = { worlds: [], news: [], over: [] };
    let link;
    const joining = createJoining({
      dial: async () => {
        const pair = linkPair();
        hosting.admit(pair.host);
        link = pair.guest;
        return link;
      },
      readProfile: () => profile,
    });
    joining.listen({ world: (sent) => heard.worlds.push(sent), news: (news) => heard.news.push(news), lost: () => {}, over: (reason) => heard.over.push(reason) });
    await joining.enter();
    return { joining, heard, profile, lose: () => link.close() };
  };
  return { world, hosting, join, left };
}

const refusedWith = (code) => (error) => error.code === code;

test('a guest gets the world and then its news, and commands the hero of its own slot', async () => {
  const { world, hosting, join } = openGame();
  const { joining, heard } = await join();
  assert.equal(heard.worlds[0].slot, 1);
  hosting.tell(1, []);
  assert.equal(heard.news.length, 1);
  joining.send([{ type: COMMAND.TOGGLE_SNEAK }, { type: COMMAND.TOGGLE_NIGHT }]);
  const [guest] = world.players.slice(1);
  assert.deepEqual(hosting.takeCommands(), [{ player: guest, command: { type: COMMAND.TOGGLE_SNEAK } }]);
});

test('guests come along to another world with what they have learned', async () => {
  const { world, hosting, join } = openGame();
  const { heard } = await join();
  world.players[1].insight = 30;
  const next = createWorld(openMap());
  hosting.moveTo(next);
  assert.equal(heard.worlds.length, 2);
  assert.equal(next.players[1].insight, 30);
});

test('a guest who leaves is out of the world, and the host is told so as to save it', async () => {
  const { world, left, join } = openGame();
  const { joining } = await join();
  joining.leave();
  assert.deepEqual([world.players.length, world.slots.length, left.length], [1, 2, 1]);
});

test('a guest comes back by itself after a lost connection', async () => {
  const { world, join } = openGame();
  const { lose, heard } = await join();
  lose();
  await new Promise((resolve) => { setTimeout(resolve); });
  assert.deepEqual([world.players.length, world.slots.length, heard.worlds.length], [2, 2, 2]);
});

test('the same character playing from elsewhere takes the place of the first one', async () => {
  const { world, join } = openGame();
  const { heard, profile } = await join();
  await join(profile);
  assert.deepEqual(heard.over, [FAILURE.REPLACED]);
  assert.equal(world.players.length, 2);
});

test('the character of the host is not let in twice', async () => {
  const { world, join } = openGame();
  await assert.rejects(join({ ...createProfile({ name: 'Mara' }), id: world.host.profileId }), refusedWith(FAILURE.SAME_PROFILE));
});

test('nobody new is let in when every slot is taken', async () => {
  const { world, join } = openGame();
  for (let i = 1; i < MOST_PLAYERS; i += 1) enter(world, createProfile({ name: 'Ash' }));
  await assert.rejects(join(), refusedWith(FAILURE.FULL));
});

test('guests learn that the host closed the game', async () => {
  const { hosting, join } = openGame();
  const { heard } = await join();
  hosting.sendAway();
  assert.deepEqual(heard.over, [FAILURE.CLOSED]);
});

test('a silent guest first stands still and then is taken for lost', async () => {
  const { world, hosting, join } = openGame();
  await join();
  const guest = world.players[1];
  guest.steering.moveX = 1;
  hosting.tell(2, []);
  assert.equal(guest.steering.moveX, 0);
  for (let i = 0; i < 10; i += 1) hosting.tell(1, []);
  assert.ok(!world.players.includes(guest));
});

test('steering is sent when it changes and orders at once', () => {
  const sent = [];
  const post = createCommandPost((commands) => sent.push(commands.map(({ type }) => type)));
  const still = { ...steer({}), type: COMMAND.STEER };
  post([still], 0.016);
  post([still], 0.016);
  assert.equal(sent.length, 1);
  post([still, { type: COMMAND.TOGGLE_SNEAK }], 0.001);
  assert.deepEqual(sent[1], [COMMAND.STEER, COMMAND.TOGGLE_SNEAK]);
  post([steer({ attack: true })], 0.001);
  assert.equal(sent.length, 3);
});

test('an invitation holds the code of the game, however it is typed', () => {
  const code = createCode();
  assert.equal(codeInvited(new URL(inviteTo(code, { origin: 'https://a.example', pathname: '/game/' }))), code);
  assert.equal(properCode(` ${code.slice(0, 3).toLowerCase()} - ${code.slice(3)} `), code);
  assert.equal(codeInvited({ hash: '#elsewhere' }), '');
});
