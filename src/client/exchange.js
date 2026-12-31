import { COMMAND, EVENT } from '../shared/commands.js';
import { canExchange, isOffered, isWithinExchange, OFFERS } from '../shared/exchange.js';
import { TEXT } from '../shared/texts.js';
import { createCell, element, iconButton, MARK, setHidden } from './icons.js';

export function createExchange(world, controls, tooltip) {
  let source = null;
  const close = () => { source = null; };
  const rows = Object.fromEntries(Object.entries(OFFERS).map(([kind, offers]) => [kind, offers.map((offer, index) => (
    createRow(world, tooltip, offer, () => controls.send({ type: COMMAND.EXCHANGE, sourceId: source.id, index }))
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
      const opened = world.events.find(({ type }) => type === EVENT.OFFERS_OPENED);
      if (opened) ({ source } = opened);
      if (source && !isWithinExchange(world, source)) close();
      setHidden(view, source === null);
      if (!source) return;
      for (const [kind, some] of Object.entries(rows)) for (const row of some) row.update(kind === source.kind);
    },
  };
}

function createRow(world, tooltip, offer, accept) {
  const cellFor = (item) => {
    const cell = createCell('ware');
    tooltip.explain(cell.view, () => ({ text: TEXT.items[item] }));
    return { cell, item };
  };
  const asked = Object.entries(offer.asks).map(([item, count]) => ({ ...cellFor(item), count }));
  const got = cellFor(offer.item);
  const view = iconButton(
    'offer', TEXT.items[offer.item], accept,
    element('span', 'price', ...asked.map(({ cell }) => cell.view)), element('span', 'glyph', '→'), got.cell.view,
  );
  return {
    view,
    update(isListed) {
      setHidden(view, !isListed || !isOffered(world, offer));
      if (view.hidden) return;
      view.disabled = !canExchange(world, offer);
      for (const { cell, item, count } of asked) cell.show(item, { amount: count, dim: (world.bag[item] ?? 0) < count });
      got.cell.show(got.item, { amount: offer.count });
    },
  };
}
