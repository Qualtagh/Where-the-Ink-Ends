import { COMMAND, EVENT } from '../shared/commands.js';
import { ITEMS } from '../shared/items.js';
import { canTrade, isDealing, isOnSale, OFFERS } from '../shared/trade.js';
import { createCell, element, iconButton, MARK, setHidden } from './icons.js';

export function createTrade(world, controls, tooltip) {
  let trader = null;
  const rows = OFFERS.map((offer, index) => createRow(world, controls, tooltip, offer, index));
  const leave = () => { trader = null; };
  const view = element(
    'section', 'trade',
    ...rows.map((row) => row.view),
    iconButton('glyph leave', 'Leave', leave, MARK.NO),
  );
  view.hidden = true;
  return {
    view,
    close: leave,
    update() {
      const opened = world.events.find(({ type }) => type === EVENT.TRADE_OPENED);
      if (opened) ({ trader } = opened);
      if (trader && !isDealing(world, trader)) leave();
      setHidden(view, trader === null);
      if (trader) for (const row of rows) row.update();
    },
  };
}

function createRow(world, controls, tooltip, offer, index) {
  const cellFor = (item) => {
    const cell = createCell('ware');
    tooltip.explain(cell.view, () => ({ text: ITEMS[item].label }));
    return { cell, item };
  };
  const asked = Object.entries(offer.asks).map(([item, count]) => ({ ...cellFor(item), count }));
  const got = cellFor(offer.item);
  const view = iconButton(
    'offer', `Trade for: ${ITEMS[offer.item].label}`, () => controls.send({ type: COMMAND.TRADE, index }),
    element('span', 'price', ...asked.map(({ cell }) => cell.view)), element('span', 'glyph', '→'), got.cell.view,
  );
  return {
    view,
    update() {
      setHidden(view, !isOnSale(world, offer));
      view.disabled = !canTrade(world, offer);
      for (const { cell, item, count } of asked) cell.show(item, { amount: count, dim: (world.bag[item] ?? 0) < count });
      got.cell.show(got.item, { amount: offer.count });
    },
  };
}
