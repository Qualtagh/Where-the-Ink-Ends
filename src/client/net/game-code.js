// Without the letters and digits that are easily taken for one another.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
const INVITE = /^#join=(\w+)$/;

export function createCode() {
  return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), (byte) => LETTERS[byte % LETTERS.length]).join('');
}

export function properCode(typed) {
  return [...typed.toUpperCase()].filter((letter) => LETTERS.includes(letter)).slice(0, CODE_LENGTH).join('');
}

export function inviteTo(code, { origin, pathname }) {
  return `${origin}${pathname}#join=${code}`;
}

// Gives an empty code when the page was not opened by an invitation.
export function codeInvited({ hash }) {
  return properCode(INVITE.exec(hash)?.[1] ?? '');
}
