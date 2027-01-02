import { COMMAND, EVENT } from '../shared/commands.js';
import { companionsOf, isFreeToJoin, isWithinGiving } from '../shared/giving.js';
import { ITEMS } from '../shared/items.js';
import { heroOf } from '../shared/players.js';
import { TEXT } from '../shared/texts.js';
import { createCell, element, iconButton, MARK, setHidden } from './icons.js';
import { createPortrait } from './portrait.js';

const HOLD_MS = 500;

// What one's own party can give to another player: things, and companions who agree to go along.
export function createGiving(world, player, controls, tooltip) {
  let friend = null;
  const close = () => { friend = null; };
  const gifts = new Map();
  const companions = new Map();
  const send = (command) => controls.send({ ...command, friendSlot: friend.slot });
  const friendName = () => heroOf(friend).name;

  const receiver = createPortrait('friend', {});
  tooltip.explain(receiver.view, () => ({ text: friendName() }));
  const company = element('div', 'company-to-ask');
  const store = element('div', 'gifts');
  const view = element(
    'section', 'exchange giving',
    element('div', 'own', company, store), element('span', 'towards glyph', MARK.ONWARD), receiver.view,
    iconButton('glyph leave', TEXT.exchange.close, close, MARK.NO),
  );
  view.hidden = true;

  const open = (other) => {
    friend = other;
    for (const shown of [gifts, companions]) shown.clear();
    for (const shelf of [store, company]) shelf.replaceChildren();
  };
  // A thing given away to the last leaves an empty place, so that a quick press does not give away the next one.
  const showGifts = () => {
    for (const item of Object.keys(ITEMS)) {
      if (!player.bag[item] || gifts.has(item)) continue;
      const gift = createGift(player, tooltip, item, (count) => send({ type: COMMAND.GIVE, item, count }));
      gifts.set(item, gift);
      store.append(gift.view);
    }
    for (const gift of gifts.values()) gift.update();
  };
  const showCompanions = () => {
    const present = companionsOf(player);
    for (const [member, portrait] of companions) {
      if (present.includes(member)) continue;
      portrait.view.remove();
      companions.delete(member);
    }
    for (const member of present) {
      if (!companions.has(member)) {
        const words = () => TEXT.giving.join(member.name, friendName());
        const portrait = createPortrait('friend', { label: words(), press: () => send({ type: COMMAND.ASK_TO_JOIN, memberId: member.id }) });
        tooltip.explain(portrait.view, () => ({ text: words() }));
        companions.set(member, portrait);
        company.append(portrait.view);
      }
      companions.get(member).show(member, !isFreeToJoin(player, member));
    }
    setHidden(company, present.length === 0);
  };
  return {
    view,
    close,
    update() {
      const opened = world.events.find(({ type, slot }) => type === EVENT.OFFERS_OPENED && slot === player.slot);
      if (opened?.source.player) open(opened.source.player);
      else if (opened) close();
      if (friend && !isWithinGiving(world, player, friend)) close();
      setHidden(view, friend === null);
      if (!friend) return;
      receiver.show(friend.hero);
      showCompanions();
      showGifts();
    },
  };
}

// A press gives one, and a long one gives all there is.
function createGift(player, tooltip, item, give) {
  const cell = createCell('ware');
  const amount = () => player.bag[item] ?? 0;
  let heldSince = null;
  let isAllGiven = false;
  const view = iconButton('gift', TEXT.items[item], () => { if (!isAllGiven) give(1); }, cell.view);
  view.addEventListener('pointerdown', ({ button }) => {
    isAllGiven = false;
    heldSince = button === 0 ? performance.now() : null;
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) view.addEventListener(type, () => { heldSince = null; });
  tooltip.explain(view, () => ({ text: amount() > 1 ? TEXT.giving.holdToGiveAll(TEXT.items[item]) : TEXT.items[item] }));
  return {
    view,
    update() {
      cell.show(item, { amount: amount(), dim: amount() === 0 });
      view.disabled = amount() === 0;
      if (view.disabled) heldSince = null;
      if (heldSince === null || performance.now() - heldSince < HOLD_MS) return;
      heldSince = null;
      isAllGiven = true;
      give(amount());
    },
  };
}
