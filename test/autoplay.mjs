// autoplay.mjs — balance smoke test: a greedy stand-in player duels the Warden
// 200 times through the pure rules in game/js/state.js + ai.js.
//   node test/autoplay.mjs

import { createGame, resolveRound, startRound } from '../game/js/state.js';
import { aiTakeTurn, foeIntent, greedyPlayerTurn } from '../game/js/ai.js';

const DUELS = 200;
const tally = { you: 0, foe: 0, draw: 0 };
let totalRounds = 0;
let longest = 0;

for (let seed = 1; seed <= DUELS; seed++) {
  const state = createGame(seed * 7919);
  let guard = 0;
  while (!state.winner && guard++ < 60) {
    const intent = foeIntent(state); // telegraphed before the player commits, as in the game
    // Initiative alternates each round, as in the game: odd rounds you commit
    // first, even rounds the Warden commits first and you answer.
    if (state.turn % 2 === 1) {
      greedyPlayerTurn(state);
      if (!state.winner) aiTakeTurn(state, intent);
    } else {
      aiTakeTurn(state, intent);
      if (!state.winner) greedyPlayerTurn(state);
    }
    if (!state.winner) resolveRound(state);
    if (!state.winner) startRound(state);
  }
  if (!state.winner) throw new Error(`duel seed ${seed} never ended`);
  tally[state.winner] += 1;
  totalRounds += state.turn;
  longest = Math.max(longest, state.turn);
}

console.log(`duels: ${DUELS}`);
console.log(`greedy player wins: ${tally.you} (${(tally.you / DUELS * 100).toFixed(1)}%)`);
console.log(`warden wins:        ${tally.foe} (${(tally.foe / DUELS * 100).toFixed(1)}%)`);
console.log(`draws:              ${tally.draw}`);
console.log(`average rounds:     ${(totalRounds / DUELS).toFixed(1)} (longest ${longest})`);
