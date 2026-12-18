// state.js — Moonpetal Duel rules, pure and DOM-free so Node can auto-play it.
// A round: both duelists commit cards into three lanes (initiative alternates
// each round — committing first into empty lanes is a real edge), then each
// lane compares power and the loser takes the difference as damage. Cards fade
// at round's end; energy grows by one each round; an empty deck means fatigue.

import { buildDeck } from './cards.js';

export const LANES = 3;
export const MAX_PER_LANE = 3;
export const START_LIFE = 30;
export const HAND_LIMIT = 7;

/** Deterministic RNG (mulberry32) carried inside the state. */
export function nextRandom(state) {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffled(state, cards) {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function newDuelist(state) {
  return {
    life: START_LIFE, shield: 0, energy: 3, maxEnergy: 3,
    hand: [], deck: shuffled(state, buildDeck()), discard: [], fatigue: 0,
  };
}

export function createGame(seed = 1) {
  const state = {
    rngState: seed >>> 0 || 1,
    turn: 1,
    phase: 'player', // player | foe | resolve | over
    winner: null,    // 'you' | 'foe' | 'draw'
    you: null, foe: null,
    lanes: Array.from({ length: LANES }, () => ({ you: [], foe: [] })),
    banner: { you: 0, foe: 0 },
    log: [],
  };
  state.you = newDuelist(state);
  state.foe = newDuelist(state);
  drawCards(state, 'you', 5);
  drawCards(state, 'foe', 5);
  return state;
}

export const other = (side) => (side === 'you' ? 'foe' : 'you');

/** Draw n cards; an empty deck answers with growing fatigue damage instead. */
export function drawCards(state, side, n) {
  const d = state[side];
  const events = [];
  for (let i = 0; i < n; i++) {
    if (d.deck.length === 0) {
      d.fatigue += 1;
      const hurt = dealDamage(state, side, d.fatigue * 2);
      events.push({ kind: 'fatigue', side, amount: d.fatigue * 2, ...hurt });
    } else if (d.hand.length < HAND_LIMIT) {
      d.hand.push(d.deck.pop());
    } else {
      d.discard.push(d.deck.pop()); // overdraw burns the card
    }
  }
  return events;
}

/** Damage eats shield first, then life. Returns what got through. */
export function dealDamage(state, side, amount) {
  const d = state[side];
  const absorbed = Math.min(d.shield, amount);
  d.shield -= absorbed;
  const lifeLost = amount - absorbed;
  d.life -= lifeLost;
  checkWinner(state);
  return { absorbed, lifeLost };
}

export function checkWinner(state) {
  if (state.winner) return state.winner;
  const youDown = state.you.life <= 0;
  const foeDown = state.foe.life <= 0;
  if (youDown && foeDown) state.winner = 'draw';
  else if (foeDown) state.winner = 'you';
  else if (youDown) state.winner = 'foe';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

/** A card's power right now, including its resonance bonus if it has one. */
export function cardPower(state, side, laneIdx, card) {
  let power = card.def.power;
  if (card.def.effect?.kind === 'resonance') {
    const allyElsewhere = state.lanes.some(
      (lane, i) => i !== laneIdx && lane[side].some((c) => c.def.suit === card.def.suit),
    );
    if (allyElsewhere) power += card.def.effect.amount;
  }
  return power;
}

export function isResonating(state, side, laneIdx, card) {
  return cardPower(state, side, laneIdx, card) > card.def.power;
}

/** Total power a side holds in a lane, banner included when it holds the lane. */
export function lanePower(state, side, laneIdx) {
  const cards = state.lanes[laneIdx][side];
  if (cards.length === 0) return 0;
  return cards.reduce((sum, c) => sum + cardPower(state, side, laneIdx, c), 0) + state.banner[side];
}

export function canPlay(state, side, handIdx, laneIdx) {
  const card = state[side].hand[handIdx];
  if (!card || state.winner) return false;
  if (state[side].energy < card.def.cost) return false;
  if (state.lanes[laneIdx][side].length >= MAX_PER_LANE) return false;
  return true;
}

/** Play a hand card into a lane and fire its effect. Returns event list. */
export function playCard(state, side, handIdx, laneIdx) {
  if (!canPlay(state, side, handIdx, laneIdx)) return null;
  const d = state[side];
  const [card] = d.hand.splice(handIdx, 1);
  d.energy -= card.def.cost;
  state.lanes[laneIdx][side].push(card);
  const events = [{ kind: 'play', side, lane: laneIdx, card }];
  const fx = card.def.effect;
  if (fx) {
    if (fx.kind === 'shield') { d.shield = Math.min(12, d.shield + fx.amount); events.push({ kind: 'shield', side, amount: fx.amount }); }
    if (fx.kind === 'mend') { const healed = Math.min(START_LIFE - d.life, fx.amount); d.life += healed; events.push({ kind: 'mend', side, amount: healed }); }
    if (fx.kind === 'draw') events.push(...drawCards(state, side, fx.amount));
    if (fx.kind === 'bloom') { d.energy += fx.amount; events.push({ kind: 'bloom', side, amount: fx.amount }); }
    if (fx.kind === 'banner') { state.banner[side] += fx.amount; events.push({ kind: 'banner', side, amount: fx.amount }); }
    if (fx.kind === 'spark') {
      const hurt = dealDamage(state, other(side), fx.amount);
      events.push({ kind: 'spark', side, target: other(side), amount: fx.amount, ...hurt });
    }
  }
  checkWinner(state);
  return events;
}

/** Compare the three lanes; each loser takes the power difference. Cards fade. */
export function resolveRound(state) {
  const events = [];
  for (let laneIdx = 0; laneIdx < LANES; laneIdx++) {
    const youPower = lanePower(state, 'you', laneIdx);
    const foePower = lanePower(state, 'foe', laneIdx);
    let hurt = null;
    let amount = 0;
    let absorbed = 0;
    let lifeLost = 0;
    if (youPower !== foePower) {
      hurt = youPower > foePower ? 'foe' : 'you';
      amount = Math.abs(youPower - foePower);
      ({ absorbed, lifeLost } = dealDamage(state, hurt, amount));
    }
    events.push({ kind: 'lane', lane: laneIdx, youPower, foePower, hurt, amount, absorbed, lifeLost });
  }
  for (const lane of state.lanes) {
    state.you.discard.push(...lane.you);
    state.foe.discard.push(...lane.foe);
    lane.you = [];
    lane.foe = [];
  }
  state.banner = { you: 0, foe: 0 };
  checkWinner(state);
  return events;
}

/** Next round: energy refills and grows, both duelists draw two. */
export function startRound(state) {
  if (state.winner) return [];
  state.turn += 1;
  const events = [];
  for (const side of ['you', 'foe']) {
    const d = state[side];
    d.maxEnergy = Math.min(8, 2 + state.turn);
    d.energy = d.maxEnergy;
    events.push(...drawCards(state, side, 2));
  }
  state.phase = 'player';
  checkWinner(state);
  return events;
}
