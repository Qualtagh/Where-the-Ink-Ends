import { COMMAND, ORDER } from '../shared/commands.js';
import { TEXT } from '../shared/texts.js';
import { portraitOf } from './draw/figures.js';
import { element, iconButton, MARK, picture, setHidden, setShare } from './icons.js';

const SEATS = 5;

// The portraits of the party on a fixed row of seats. When there are more of them than seats, they turn in a ring.
export function createCompany(player, controls, tooltip) {
  const cards = new Map();
  const vacant = Array.from({ length: SEATS }, (_, seat) => {
    const view = element('div', 'card vacant', element('div', 'face'));
    view.style.order = seat;
    return view;
  });
  const seats = element('div', 'seats', ...vacant);
  let first = 0;
  let played = null;
  const turn = (by) => { first = (first + by + cards.size) % cards.size; };
  const arrow = (mark, label, by) => {
    const button = iconButton('turn glyph', label, () => turn(by), mark);
    tooltip.explain(button, () => ({ text: label }));
    return button;
  };
  const arrows = [arrow(MARK.BACK, TEXT.panel.previous, -1), arrow(MARK.ONWARD, TEXT.panel.next, 1)];
  const followParty = () => {
    for (const [member, { view }] of cards) {
      if (player.party.includes(member)) continue;
      view.remove();
      cards.delete(member);
    }
    for (const member of player.party) {
      if (cards.has(member)) continue;
      cards.set(member, createCard(player, controls, tooltip, member));
      seats.append(cards.get(member).view);
    }
    if (cards.size <= SEATS) first = 0;
  };
  const seatOf = (slot) => (slot - first + cards.size) % cards.size;
  const keepPlayedInSight = () => {
    if (played === player.hero) return;
    played = player.hero;
    const seat = seatOf(controls.heroSlot());
    if (seat >= SEATS) turn(seat - SEATS + 1);
  };
  return {
    view: element('div', 'company', arrows[0], seats, arrows[1]),
    update() {
      followParty();
      keepPlayedInSight();
      for (const button of arrows) setHidden(button, cards.size <= SEATS);
      vacant.forEach((view, seat) => setHidden(view, seat < cards.size));
      player.party.forEach((member, slot) => {
        const card = cards.get(member);
        const seat = seatOf(slot);
        setHidden(card.view, seat >= SEATS);
        if (card.view.style.order !== String(seat)) card.view.style.order = seat;
        card.update();
      });
    },
  };
}

function createCard(player, controls, tooltip, member) {
  const slot = () => player.party.indexOf(member);
  const face = iconButton(
    'face', member.name, () => controls.send({ type: COMMAND.PLAY, slot: slot() }), picture(portraitOf(member)),
  );
  const wounds = element('div', 'wounds');
  const life = element('div', 'life', wounds);
  const order = iconButton('order glyph', TEXT.panel.callMemberBack(member.name), () => controls.send({ type: COMMAND.FOLLOW, slots: [slot()] }), MARK.STAY);
  tooltip.explain(face, () => ({ text: member.wounds > 0 ? TEXT.panel.wounded(member.name) : member.name }));
  tooltip.explain(order, () => ({ text: TEXT.panel.callBack }));
  const view = element('div', 'card', life, face, order);
  return {
    view,
    update() {
      const fallen = member.health <= 0;
      setShare(life, fallen ? member.revival : member.health / member.maxHealth);
      setShare(wounds, fallen ? 0 : member.wounds / member.maxHealth);
      setHidden(order, member.order.type !== ORDER.STAY);
      view.classList.toggle('playing', member === player.hero);
      view.classList.toggle('fallen', fallen);
    },
  };
}
