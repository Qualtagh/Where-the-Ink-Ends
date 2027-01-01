import { COMMAND, ORDER } from '../shared/commands.js';
import { TEXT } from '../shared/texts.js';
import { portraitOf } from './draw/figures.js';
import { element, iconButton, MARK, picture, setHidden, setShare } from './icons.js';

const SEATS = 5;

// The portraits of the party on a fixed row of seats. When there are more of them than seats, they turn in a ring.
export function createCompany(player, controls, tooltip) {
  const cards = [];
  const vacant = Array.from({ length: SEATS }, (_, seat) => {
    const view = element('div', 'card vacant', element('div', 'face'));
    view.style.order = seat;
    return view;
  });
  const seats = element('div', 'seats', ...vacant);
  let first = 0;
  let played = null;
  const turn = (by) => { first = (first + by + cards.length) % cards.length; };
  const arrow = (mark, label, by) => {
    const button = iconButton('turn glyph', label, () => turn(by), mark);
    tooltip.explain(button, () => ({ text: label }));
    return button;
  };
  const arrows = [arrow(MARK.BACK, TEXT.panel.previous, -1), arrow(MARK.ONWARD, TEXT.panel.next, 1)];
  const welcomeNewcomers = () => {
    for (const [slot, member] of [...player.party.entries()].slice(cards.length)) {
      const card = createCard(player, controls, tooltip, member, slot);
      cards.push(card);
      seats.append(card.view);
    }
  };
  const seatOf = (slot) => (slot - first + cards.length) % cards.length;
  const keepPlayedInSight = () => {
    if (played === player.hero) return;
    played = player.hero;
    const seat = seatOf(controls.heroSlot());
    if (seat >= SEATS) turn(seat - SEATS + 1);
  };
  return {
    view: element('div', 'company', arrows[0], seats, arrows[1]),
    update() {
      welcomeNewcomers();
      keepPlayedInSight();
      for (const button of arrows) setHidden(button, cards.length <= SEATS);
      vacant.forEach((view, seat) => setHidden(view, seat < cards.length));
      cards.forEach((card, slot) => {
        const seat = seatOf(slot);
        setHidden(card.view, seat >= SEATS);
        if (card.view.style.order !== String(seat)) card.view.style.order = seat;
        card.update();
      });
    },
  };
}

function createCard(player, controls, tooltip, member, slot) {
  const face = iconButton(
    'face', member.name, () => controls.send({ type: COMMAND.PLAY, slot }), picture(portraitOf(member)),
  );
  const wounds = element('div', 'wounds');
  const life = element('div', 'life', wounds);
  const order = iconButton('order glyph', TEXT.panel.callMemberBack(member.name), () => controls.send({ type: COMMAND.FOLLOW, slots: [slot] }), MARK.STAY);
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
