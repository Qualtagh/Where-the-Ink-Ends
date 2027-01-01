import { LANGUAGE, TEXT } from '../shared/texts.js';

const AGO = new Intl.RelativeTimeFormat(LANGUAGE, { numeric: 'auto', style: 'short' });
const UNITS = Object.freeze([['day', 86_400], ['hour', 3600], ['minute', 60]]);

export function ageOf(at) {
  const seconds = (Date.now() - at) / 1000;
  const [unit, length] = UNITS.find(([, each]) => seconds >= each) ?? UNITS.at(-1);
  return seconds < 60 ? TEXT.moments.justNow : AGO.format(-Math.floor(seconds / length), unit);
}
