// cards.js — the Moonpetal card pool: four suits told apart by colour and shape,
// sixteen original cards, and the 24-card deck both duelists draw from.

export const SUITS = {
  moon:  { id: 'moon',  label: 'Moon',  color: '#b78cff', deep: '#4b2a86', shape: 'crescent' },
  leaf:  { id: 'leaf',  label: 'Leaf',  color: '#5fd68a', deep: '#14532d', shape: 'leaf' },
  flame: { id: 'flame', label: 'Flame', color: '#ff8a4c', deep: '#7c2d12', shape: 'flame' },
  tide:  { id: 'tide',  label: 'Tide',  color: '#4cc9e8', deep: '#0c4a6e', shape: 'droplet' },
};

// effect kinds: shield (absorb damage), draw, mend (heal), spark (direct damage),
// banner (+power to every lane you hold this round), bloom (+1 energy now),
// resonance is a passive: +3 power while a same-suit ally stands in another lane.
export const CARD_DEFS = [
  // Moon — shields, foresight, resonance
  { id: 'crescent-guard',   name: 'Crescent Guard',   suit: 'moon',  cost: 1, power: 2, effect: { kind: 'shield', amount: 3 }, text: 'Shield +3' },
  { id: 'moonpetal-oracle', name: 'Moonpetal Oracle', suit: 'moon',  cost: 2, power: 3, effect: { kind: 'draw', amount: 1 },   text: 'Draw 1 card' },
  { id: 'lunar-bloom',      name: 'Lunar Bloom',      suit: 'moon',  cost: 3, power: 5, effect: { kind: 'resonance', amount: 3 }, text: 'Resonance +3' },
  { id: 'queen-of-eclipses',name: 'Queen of Eclipses',suit: 'moon',  cost: 5, power: 8, effect: { kind: 'shield', amount: 5 }, text: 'Shield +5' },
  // Leaf — mending and the banner that lifts every lane
  { id: 'sprout-sprite',    name: 'Sprout Sprite',    suit: 'leaf',  cost: 1, power: 2, effect: { kind: 'mend', amount: 2 },   text: 'Heal 2 life' },
  { id: 'thorn-ranger',     name: 'Thorn Ranger',     suit: 'leaf',  cost: 2, power: 4, effect: { kind: 'resonance', amount: 3 }, text: 'Resonance +3' },
  { id: 'grove-standard',   name: 'Grove Standard',   suit: 'leaf',  cost: 3, power: 3, effect: { kind: 'banner', amount: 1 },   text: 'All your lanes +1' },
  { id: 'elder-treant',     name: 'Elder Treant',     suit: 'leaf',  cost: 5, power: 9, effect: { kind: 'mend', amount: 3 },   text: 'Heal 3 life' },
  // Flame — raw power and sparks that ignore the lanes
  { id: 'ember-imp',        name: 'Ember Imp',        suit: 'flame', cost: 1, power: 3, effect: null,                              text: 'Swift and fearless' },
  { id: 'cinder-duelist',   name: 'Cinder Duelist',   suit: 'flame', cost: 2, power: 4, effect: { kind: 'spark', amount: 1 },    text: 'Spark: 1 damage' },
  { id: 'blaze-phoenix',    name: 'Blaze Phoenix',    suit: 'flame', cost: 4, power: 7, effect: { kind: 'spark', amount: 2 },    text: 'Spark: 2 damage' },
  { id: 'ember-wyrm',       name: 'Ember Wyrm',       suit: 'flame', cost: 6, power: 11, effect: null,                             text: 'The garden holds its breath' },
  // Tide — energy, cards, calm shields
  { id: 'ripple-adept',     name: 'Ripple Adept',     suit: 'tide',  cost: 1, power: 2, effect: { kind: 'bloom', amount: 1 },    text: '+1 energy now' },
  { id: 'wave-dancer',      name: 'Wave Dancer',      suit: 'tide',  cost: 2, power: 3, effect: { kind: 'draw', amount: 1 },     text: 'Draw 1 card' },
  { id: 'tidal-knight',     name: 'Tidal Knight',     suit: 'tide',  cost: 3, power: 5, effect: { kind: 'shield', amount: 3 },   text: 'Shield +3' },
  { id: 'deep-current',     name: 'Deep Current Serpent', suit: 'tide', cost: 5, power: 8, effect: { kind: 'mend', amount: 3 }, text: 'Heal 3 life' },
];

export const cardById = (id) => CARD_DEFS.find((c) => c.id === id);

// Each duelist's 24-card deck: cheap cards twice, the great ones once.
const DECK_RECIPE = [
  ['crescent-guard', 2], ['moonpetal-oracle', 2], ['lunar-bloom', 1], ['queen-of-eclipses', 1],
  ['sprout-sprite', 2], ['thorn-ranger', 2], ['grove-standard', 1], ['elder-treant', 1],
  ['ember-imp', 2], ['cinder-duelist', 2], ['blaze-phoenix', 1], ['ember-wyrm', 1],
  ['ripple-adept', 2], ['wave-dancer', 2], ['tidal-knight', 1], ['deep-current', 1],
];

let instanceSeq = 0;
/** A fresh, unshuffled deck of card instances for one duelist. */
export function buildDeck() {
  const deck = [];
  for (const [id, copies] of DECK_RECIPE) {
    for (let i = 0; i < copies; i++) deck.push({ uid: `${id}#${instanceSeq++}`, def: cardById(id) });
  }
  return deck;
}
