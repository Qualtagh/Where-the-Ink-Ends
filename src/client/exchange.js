import { COMMAND, EVENT } from '../shared/commands.js';
import { canExchange, isOffered, isWithinExchange, OFFERS } from '../shared/exchange.js';
import { countOwned, itemsFor } from '../shared/payment.js';
import { TEXT } from '../shared/texts.js';
import { createCell, element, iconButton, MARK, setHidden } from './icons.js';

export function createExchange(world, player, controls, tooltip) {
  let source = null;
  const close = () => { source = null; };
  const rows = Object.fromEntries(Object.entries(OFFERS).map(([kind, offers]) => [kind, offers.map((offer, index) => (
    createRow(world, player, tooltip, offer, () => controls.send({ type: COMMAND.EXCHANGE, sourceId: source.id, index }))
  ))]));
  const view = element(
    'section', 'exchange',
    ...Object.values(rows).flat().map((row) => row.view),
    iconButton('glyph leave', TEXT.exchange.close, close, MARK.NO),
  );
  view.hidden = true;
  return {
    view,
    close,
    update() {
      const opened = world.events.find(({ type, slot }) => type === EVENT.OFFERS_OPENED && slot === player.slot);
      if (opened) source = opened.source.player ? null : opened.source;
      if (source && !isWithinExchange(world, player, source)) close();
      setHidden(view, source === null);
      if (!source) return;
      for (const [kind, some] of Object.entries(rows)) for (const row of some) row.update(kind === source.kind);
    },
  };
}

function createRow(world, player, tooltip, offer, accept) {
  const cellFor = (item) => {
    const cell = createCell('ware');
    tooltip.explain(cell.view, () => ({ text: TEXT.items[item] }));
    return { cell, item };
  };
  const asked = Object.entries(offer.asks).map(([ask, count]) => ({ ask, count, choices: itemsFor(ask).map(cellFor) }));
  const got = cellFor(offer.item);
  const view = iconButton(
    'offer', TEXT.items[offer.item], accept,
    element('span', 'price', ...asked.flatMap(({ choices }) => choices.flatMap(({ cell }, i) => (i > 0 ? ['/', cell.view] : [cell.view])))), element('span', 'glyph', '→'), got.cell.view,
  );
  return {
    view,
    update(isListed) {
      setHidden(view, !isListed || !isOffered(world, player, offer));
      if (view.hidden) return;
      view.disabled = !canExchange(world, player, offer);
      for (const { ask, count, choices } of asked) {
        const dim = countOwned(player, ask) < count;
        for (const { cell, item } of choices) cell.show(item, { amount: count, dim });
      }
      got.cell.show(got.item, { amount: offer.count });
    },
  };
}
