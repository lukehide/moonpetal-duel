// main.js — boot, turn flow (you play → the Warden answers → lanes clash),
// and the deterministic ?shot= scenes used for the entry screenshots.

import { cardById } from './cards.js';
import { createGame, lanePower, playCard, resolveRound, startRound } from './state.js';
import { aiPlayOne, foeIntent } from './ai.js';
import { renderApp, LANE_NAMES } from './render.js';
import { bindInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let state = createGame((Date.now() % 2147483647) || 1);
const ui = {
  screen: 'title', selected: null, intent: null, message: '',
  highlightLane: null, pops: [], muted: false, busy: false,
  justPlayedUid: null, dealing: false, banner: null, foeAlreadyPlayed: false,
};

function draw() { renderApp(stage, state, ui); }

function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);

function pop(text, cls, x, y) {
  const entry = { text, cls, x, y };
  ui.pops = [...ui.pops, entry];
  setTimeout(() => { ui.pops = ui.pops.filter((p) => p !== entry); draw(); }, 1200);
}

/** Turn playCard events into pops and sounds. Lane x-positions in stage %. */
const LANE_X = [19, 50, 81];
function announce(events) {
  for (const e of events ?? []) {
    if (e.kind === 'play') {
      ui.justPlayedUid = e.card.uid;
      sfx(e.side === 'you' ? 'play' : 'foePlay');
    }
    if (e.kind === 'spark') {
      pop(`-${e.amount} ⚡`, e.target === 'you' ? 'hurt-you' : 'hurt-foe', e.target === 'you' ? 12 : 88, e.target === 'you' ? 82 : 12);
      sfx('hit');
    }
    if (e.kind === 'shield') { pop(`⛨ +${e.amount}`, 'good', e.side === 'you' ? 12 : 88, e.side === 'you' ? 82 : 12); sfx('shield'); }
    if (e.kind === 'mend' && e.amount > 0) pop(`♥ +${e.amount}`, 'good', e.side === 'you' ? 12 : 88, e.side === 'you' ? 82 : 12);
    if (e.kind === 'banner') pop('All lanes +1', 'good', 50, e.side === 'you' ? 62 : 34);
    if (e.kind === 'fatigue') pop(`Fatigue -${e.amount}`, e.side === 'you' ? 'hurt-you' : 'hurt-foe', e.side === 'you' ? 12 : 88, e.side === 'you' ? 82 : 12);
  }
}

function finishIfOver() {
  if (!state.winner) return false;
  ui.screen = state.winner === 'you' ? 'win' : 'loss';
  ui.selected = null;
  ui.busy = false;
  ui.banner = null;
  sfx(ui.screen === 'win' ? 'win' : 'loss');
  draw();
  return true;
}

function newGame() {
  state = createGame((Date.now() % 2147483647) || 1);
  ui.screen = 'table';
  ui.selected = null;
  ui.busy = false;
  ui.banner = null;
  ui.intent = foeIntent(state);
  ui.foeAlreadyPlayed = false;
  ui.message = 'Your move — play cards into the lanes, then End Turn. The Warden answers after you.';
  ui.dealing = true;
  draw();
  setTimeout(() => { ui.dealing = false; }, 900);
}

function pickHand(index) {
  if (ui.screen !== 'table' || ui.busy) return;
  const card = state.you.hand[index];
  if (!card) return;
  ui.selected = ui.selected === index ? null : index;
  if (ui.selected !== null) {
    sfx('select');
    ui.message = state.you.energy >= card.def.cost
      ? `${card.def.name} chosen — click a lane (Q / W / E) to play it.`
      : `${card.def.name} costs ${card.def.cost}⚡ but you have ${state.you.energy}⚡.`;
  }
  draw();
}

function pickLane(laneIdx) {
  if (ui.screen !== 'table' || ui.busy) return;
  if (ui.selected === null) {
    ui.message = 'Pick a card from your hand first, then a lane.';
    draw();
    return;
  }
  const card = state.you.hand[ui.selected];
  if (state.you.energy < card.def.cost) {
    ui.message = `Not enough energy for ${card.def.name} (${card.def.cost}⚡).`;
    draw();
    return;
  }
  if (state.lanes[laneIdx].you.length >= 3) {
    ui.message = `${LANE_NAMES[laneIdx]} is full (3 cards).`;
    draw();
    return;
  }
  const events = playCard(state, 'you', ui.selected, laneIdx);
  ui.selected = null;
  ui.message = `${card.def.name} takes ${LANE_NAMES[laneIdx]}. Play more, or End Turn.`;
  announce(events);
  draw();
  finishIfOver();
}

/** The Warden commits its cards one by one, following its telegraphed intent. */
async function foePhase() {
  for (let guard = 0; guard < 8; guard++) {
    const events = aiPlayOne(state, ui.intent);
    if (!events) break;
    const played = events.find((e) => e.kind === 'play');
    ui.message = `Warden plays ${played.card.def.name} into ${LANE_NAMES[played.lane]}.`;
    announce(events);
    draw();
    if (finishIfOver()) return false;
    await sleep(720);
  }
  return true;
}

async function endTurn() {
  if (ui.screen !== 'table' || ui.busy) return;
  ui.busy = true;
  ui.selected = null;
  if (!ui.foeAlreadyPlayed) {
    ui.banner = '☾ The Warden answers your play…';
    ui.message = '';
    draw();
    await sleep(650);
    if (!await foePhase()) return;
  }

  ui.banner = '⚔ The lanes clash — higher power deals the difference as damage!';
  ui.message = '';
  draw();
  await sleep(550);
  for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
    const youPower = lanePower(state, 'you', laneIdx);
    const foePower = lanePower(state, 'foe', laneIdx);
    ui.highlightLane = laneIdx;
    if (youPower !== foePower) {
      const foeHurt = youPower > foePower;
      pop(`-${Math.abs(youPower - foePower)} ♥`, foeHurt ? 'hurt-foe' : 'hurt-you',
        LANE_X[laneIdx], foeHurt ? 26 : 58);
      sfx('hit');
      ui.message = `${LANE_NAMES[laneIdx]}: ${youPower} vs ${foePower} — ${foeHurt ? 'the Warden' : 'you'} take${foeHurt ? 's' : ''} ${Math.abs(youPower - foePower)} damage.`;
    } else {
      ui.message = `${LANE_NAMES[laneIdx]}: ${youPower} vs ${foePower} — perfectly even, no damage.`;
    }
    draw();
    await sleep(780);
  }
  ui.highlightLane = null;
  resolveRound(state);
  draw();
  if (finishIfOver()) return;
  await sleep(500);

  const events = startRound(state);
  ui.intent = foeIntent(state);
  ui.dealing = true;
  announce(events);
  if (finishIfOver()) return;
  // Initiative alternates: on even rounds the Warden commits first, face up,
  // and you answer with full information. (Auto-play showed committing first
  // into empty lanes is a large edge, so neither side keeps it.)
  if (state.turn % 2 === 0) {
    ui.banner = '☾ The Warden holds initiative this round and commits first…';
    ui.message = `Round ${state.turn} — energy refilled to ${state.you.maxEnergy}⚡, two cards drawn.`;
    draw();
    await sleep(800);
    if (!await foePhase()) return;
    ui.foeAlreadyPlayed = true;
    ui.intent = null;
    ui.banner = '☾ The Warden has committed — answer its lanes, then End Turn to clash.';
    ui.message = 'Its cards are face up: flip the lanes you can, concede the rest.';
  } else {
    ui.foeAlreadyPlayed = false;
    ui.banner = null;
    ui.message = `Round ${state.turn} — energy refilled to ${state.you.maxEnergy}⚡, two cards drawn. Your move.`;
  }
  ui.busy = false;
  draw();
  setTimeout(() => { ui.dealing = false; }, 900);
}

function onAction(action) {
  if (action === 'start' || action === 'restart') { newGame(); return; }
  if (action === 'end-turn') { endTurn(); return; }
  if (action === 'confirm') {
    if (ui.screen === 'title' || ui.screen === 'win' || ui.screen === 'loss') newGame();
    else endTurn();
    return;
  }
  if (action === 'mute') {
    setMuted(!isMuted());
    ui.muted = isMuted();
    draw();
    return;
  }
  if (action === 'deselect') { ui.selected = null; draw(); }
}

/* ---------- deterministic screenshot scenes (?shot=table|title|win|loss) ---------- */
let shotSeq = 0;
const inst = (id) => ({ uid: `${id}#shot${shotSeq++}`, def: cardById(id) });
const handOf = (...ids) => ids.map(inst);

function shotScene(name) {
  stage.classList.add('shot');
  state = createGame(20261218);
  ui.dealing = false;
  ui.busy = false;
  if (name === 'title') {
    ui.screen = 'title';
    return;
  }
  // A composed mid-duel: resonance glowing, lanes split both ways, clash pop up.
  state.turn = 4;
  Object.assign(state.you, {
    life: 24, shield: 3, energy: 5, maxEnergy: 6,
    hand: handOf('blaze-phoenix', 'queen-of-eclipses', 'wave-dancer', 'grove-standard', 'ember-imp'),
  });
  Object.assign(state.foe, {
    life: 19, shield: 0, energy: 2, maxEnergy: 6,
    hand: handOf('crescent-guard', 'thorn-ranger', 'ripple-adept', 'sprout-sprite', 'cinder-duelist'),
  });
  state.you.deck = state.you.deck.slice(0, 11);
  state.foe.deck = state.foe.deck.slice(0, 12);
  state.you.discard = handOf('ember-imp', 'ripple-adept', 'sprout-sprite', 'crescent-guard');
  state.lanes = [
    { you: handOf('lunar-bloom'), foe: handOf('tidal-knight') },
    { you: handOf('cinder-duelist'), foe: handOf('blaze-phoenix') },
    { you: handOf('crescent-guard', 'sprout-sprite'), foe: handOf('ember-imp') },
  ];
  ui.intent = { lane: 1, suit: 'flame', cost: 4 };
  ui.screen = 'table';
  ui.banner = '⚔ The lanes clash — higher power deals the difference as damage!';
  ui.message = 'Lane I: 8 vs 5 — the Warden takes 3 damage. Resonance: Lunar Bloom +3 beside a Moon ally.';
  ui.highlightLane = 0;
  ui.pops = [{ text: '-3 ♥', cls: 'hurt-foe', x: 17, y: 24 }];
  if (name === 'win' || name === 'loss') {
    state.turn = 7;
    ui.banner = null;
    ui.pops = [];
    ui.highlightLane = null;
    ui.message = '';
    if (name === 'win') {
      Object.assign(state.you, { life: 14, shield: 2 });
      Object.assign(state.foe, { life: 0 });
      ui.screen = 'win';
    } else {
      Object.assign(state.you, { life: 0, shield: 0 });
      Object.assign(state.foe, { life: 11 });
      ui.screen = 'loss';
    }
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) shotScene(shot);
bindInput(stage, { onHand: pickHand, onLane: pickLane, onAction });
fitStage();
draw();
