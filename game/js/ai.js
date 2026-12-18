// ai.js — the Warden of the Night Garden: a readable opponent.
// Its intent (the lane it means to strike, and with which suit) is shown to the
// player before they commit, and its plays follow that intent, so every round
// is a small act of reading and countering rather than a coin flip.

import { LANES, canPlay, lanePower, nextRandom, playCard } from './state.js';

/** What one play is worth to the Warden: lane swing first, effects second. */
export function evaluatePlay(state, handIdx, laneIdx, intentLane) {
  const card = state.foe.hand[handIdx];
  if (!card || !canPlay(state, 'foe', handIdx, laneIdx)) return -Infinity;
  const before = lanePower(state, 'foe', laneIdx) - lanePower(state, 'you', laneIdx);
  // Simulate the card landing (resonance included) without mutating for real.
  state.lanes[laneIdx].foe.push(card);
  const after = lanePower(state, 'foe', laneIdx) - lanePower(state, 'you', laneIdx);
  state.lanes[laneIdx].foe.pop();

  // Every point of lane difference is a point of damage, so value it almost
  // linearly — but concede a lane that is already lost instead of feeding it,
  // and stop piling onto a lane that is already won by a wide margin.
  const swingValue = (diff) => (diff > 0 ? Math.min(diff, 8) + 0.3 : diff * 0.85);
  let score = (swingValue(after) - swingValue(before)) * 2.2;
  if (before <= 0 && after > 0) score += 1.2;            // taking a lane outright
  if (before < -4 && after <= 0) score -= 2.0;           // a lost lane stays lost
  if (laneIdx === intentLane) score += 0.9;              // the Warden keeps its word
  const fx = card.def.effect;
  if (fx) {
    if (fx.kind === 'spark') score += fx.amount * 2.0;
    if (fx.kind === 'shield') score += fx.amount * 0.7;
    if (fx.kind === 'mend') score += Math.min(fx.amount, 30 - state.foe.life) * 0.8;
    if (fx.kind === 'draw') score += 1.8;
    if (fx.kind === 'bloom') score += 1.4;
    if (fx.kind === 'banner') score += 1.2 * state.lanes.filter((l) => l.foe.length).length;
  }
  score -= card.def.cost * 0.18;                          // keep a little powder dry
  return score;
}

/**
 * The Warden's telegraphed plan for this round, computed from its hand before
 * the player moves: the lane its strongest affordable card wants, and its suit.
 */
export function foeIntent(state) {
  // The strike card is the strongest the Warden can afford this round; the lane
  // is its own choice, made before seeing your play — varied, but then binding:
  // its plays are drawn toward that lane, so the telegraph can be trusted.
  const affordable = state.foe.hand.filter((c) => c.def.cost <= state.foe.energy);
  if (affordable.length === 0) return null;
  const strike = affordable.reduce((a, b) => (b.def.power > a.def.power ? b : a));
  return {
    lane: Math.floor(nextRandom(state) * LANES),
    suit: strike.def.suit,
    cost: strike.def.cost,
  };
}

/** Play one Warden card (the best it sees), or null when it holds back. */
export function aiPlayOne(state, intent) {
  if (state.winner) return null;
  const intentLane = intent ? intent.lane : -1;
  let best = null;
  for (let h = 0; h < state.foe.hand.length; h++) {
    for (let lane = 0; lane < LANES; lane++) {
      const score = evaluatePlay(state, h, lane, intentLane) + nextRandom(state) * 0.3;
      if (best === null || score > best.score) best = { h, lane, score };
    }
  }
  if (!best || best.score < 1.0) return null; // holds back rather than waste a card
  return playCard(state, 'foe', best.h, best.lane);
}

/** Play the Warden's whole turn greedily. Returns the events, in order. */
export function aiTakeTurn(state, intent) {
  const events = [];
  for (let guard = 0; guard < 8; guard++) {
    const played = aiPlayOne(state, intent);
    if (!played) break;
    events.push(...played);
  }
  return events;
}

/** A greedy stand-in player, used by the Node auto-play balance test. */
export function greedyPlayerTurn(state) {
  const events = [];
  for (let guard = 0; guard < 8 && !state.winner; guard++) {
    let best = null;
    for (let h = 0; h < state.you.hand.length; h++) {
      const card = state.you.hand[h];
      if (state.you.energy < card.def.cost) continue;
      for (let lane = 0; lane < LANES; lane++) {
        if (state.lanes[lane].you.length >= 3) continue;
        const before = lanePower(state, 'you', lane) - lanePower(state, 'foe', lane);
        state.lanes[lane].you.push(card);
        const after = lanePower(state, 'you', lane) - lanePower(state, 'foe', lane);
        state.lanes[lane].you.pop();
        const swing = (d) => (d > 0 ? Math.min(d, 9) : d * 0.55);
        let score = (swing(after) - swing(before)) * 2.2 - card.def.cost * 0.35;
        if (card.def.effect?.kind === 'spark') score += card.def.effect.amount * 2;
        if (card.def.effect?.kind === 'draw') score += 1.8;
        if (best === null || score > best.score) best = { h, lane, score };
      }
    }
    if (!best || best.score < 1.1) break;
    const played = playCard(state, 'you', best.h, best.lane);
    if (!played) break;
    events.push(...played);
  }
  return events;
}
