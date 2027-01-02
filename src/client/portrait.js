import { portraitOf } from './draw/figures.js';
import { element, iconButton, picture, setShare } from './icons.js';

// The face of a party member in a ring of life. It can be pressed if there is something to do with it.
export function createPortrait(className, { label = '', press = null }, ...children) {
  const face = press ? iconButton('face', label, press) : element('div', 'face');
  const life = element('div', 'life');
  const view = element('div', `card ${className}`, life, face, ...children);
  let shown = null;
  return {
    view,
    show(member, isDisabled = false) {
      const portrait = portraitOf(member);
      if (portrait !== shown) face.replaceChildren(picture(portrait));
      shown = portrait;
      setShare(life, Math.max(0, member.health) / member.maxHealth);
      view.classList.toggle('fallen', member.health <= 0);
      if (press) face.disabled = isDisabled;
    },
  };
}
