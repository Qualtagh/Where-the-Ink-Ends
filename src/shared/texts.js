// Every word the player can read. The rest of the code takes its words from here.
export const LANGUAGE = 'en';

export const TEXT = Object.freeze({
  menu: {
    menu: 'Menu', fullScreen: 'Full screen', day: 'Day', night: 'Night', moments: 'Earlier moments', anew: 'New world',
    question: 'Start over and lose this world?', yes: 'New world', no: 'Keep this world',
  },
  moments: {
    keep: 'Keep', return: 'Return here', returnTo: (age) => `Return to the moment ${age}`, forget: 'Forget', close: 'Go on playing', justNow: 'just now',
  },
  panel: {
    inventory: 'Inventory', skills: 'Skills', sneak: 'Sneak', autoAttack: 'Auto-attack', wait: 'Wait here', callBack: 'Call back',
    second: 'Hold: shield or heavy blow', previous: 'Previous', next: 'Next',
    callMemberBack: (name) => `Call ${name} back`, wounded: (name) => `${name}: wounded, needs food or sleep`,
  },
  stats: { attack: 'Attack', defence: 'Defence', speed: 'Speed' },
  progress: { level: 'Level', nextPoint: 'Next point', points: 'Points to spend' },
  // What opens a branch of skills.
  branches: { hands: 'Build something', fire: 'Find a book in a ruin', beasts: 'Tame a pet' },
  skills: {
    might: 'Stronger attacks',
    quickness: 'Faster attacks',
    whirl: 'Heavy blow hits all around',
    hardiness: 'More health',
    mending: 'Heal in a fight',
    parry: 'Easier to daze with a shield',
    softStep: 'Faster sneaking',
    stillness: 'Harder to notice',
    ambush: 'Double harm to the unaware',
    gathering: 'More wood, stone and cloth',
    sturdiness: 'Sturdier buildings',
    clockwork: 'Faster turrets',
    fireproof: 'Half harm from fire',
    wildfire: 'Wider bombs and fireballs',
    scorching: 'Fire hurts foes more',
    pack: 'Stronger, healthier pets',
    nineLives: 'Fallen pets get up',
    nightKin: 'Panthers leave you alone',
  },
});
