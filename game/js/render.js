// render.js — draws the whole table from state: the Warden's hand of card backs,
// three lanes with their running totals, your fanned hand, and the overlays.

import { SUITS, cardById } from './cards.js';
import { START_LIFE, cardPower, isResonating, lanePower } from './state.js';

export const LANE_NAMES = ['Lane I', 'Lane II', 'Lane III'];
const LANE_KEYS = ['Q', 'W', 'E'];

const SUIT_PATHS = {
  crescent: 'M20.5 13.2A8.6 8.6 0 1 1 10.8 3.5a7 7 0 0 0 9.7 9.7Z',
  leaf: 'M20 4C11 4.6 5.2 10.4 4.6 19.4 13.6 18.8 19.4 13 20 4ZM4.6 19.4C7 14 11 10 16 7.4',
  flame: 'M12 2.6c.9 3.5-2.7 5.3-2.7 8.4a4.7 4.7 0 0 0 9.4 0c0-1.9-.9-3.4-2-4.8-.4 1-1 1.8-2 2.2.4-2.3-.6-4.6-2.7-5.8Z',
  droplet: 'M12 2.8c3.6 4.3 6.2 7.8 6.2 11.2a6.2 6.2 0 1 1-12.4 0C5.8 10.6 8.4 7.1 12 2.8Z',
};

/** Inline SVG suit mark — colour and shape both name the suit. */
export function suitIcon(suitId, size = 22) {
  const suit = SUITS[suitId];
  return `<svg class="suit-icon" width="${size}" height="${size}" viewBox="0 0 24 24" aria-label="${suit.label}">
    <path d="${SUIT_PATHS[suit.shape]}" fill="${suit.color}" stroke="rgba(0,0,0,.35)" stroke-width="0.8"/></svg>`;
}

function costOrb(def, affordable = true) {
  return `<span class="cost-orb${affordable ? '' : ' cost-short'}" title="Energy cost">${def.cost}</span>`;
}

/** A full-size hand card: cost, suit, art, name, power and effect all readable. */
export function handCardHtml(card, opts = {}) {
  const { def } = card;
  const suit = SUITS[def.suit];
  const cls = ['card', 'hand-card', opts.selected ? 'selected' : '', opts.affordable === false ? 'unaffordable' : '']
    .filter(Boolean).join(' ');
  return `<button class="${cls}" data-hand="${opts.index}" style="--suit:${suit.color};--suit-deep:${suit.deep};--deal:${opts.index ?? 0}"
      aria-label="${def.name}, cost ${def.cost}, power ${def.power}, ${def.text}">
    ${costOrb(def, opts.affordable !== false)}
    <span class="card-suit">${suitIcon(def.suit, 26)}</span>
    <span class="card-art">${suitIcon(def.suit, 74)}<span class="art-ring"></span></span>
    <span class="card-name">${def.name}</span>
    <span class="card-text">${def.text}</span>
    <span class="card-power"><small>POWER</small>${def.power}</span>
    <span class="card-key">${(opts.index ?? 0) + 1}</span>
  </button>`;
}

/** A smaller card standing in a lane, power first. */
export function laneCardHtml(state, side, laneIdx, card, justPlayed = false) {
  const { def } = card;
  const suit = SUITS[def.suit];
  const power = cardPower(state, side, laneIdx, card);
  const resonating = isResonating(state, side, laneIdx, card);
  return `<div class="card lane-card${resonating ? ' resonating' : ''}${justPlayed ? ' just-played' : ''}" style="--suit:${suit.color};--suit-deep:${suit.deep}"
      title="${def.name} — ${def.text}">
    ${costOrb(def)}
    <span class="card-suit">${suitIcon(def.suit, 20)}</span>
    <span class="lane-art">${suitIcon(def.suit, 40)}</span>
    <span class="lane-name">${def.name}</span>
    <span class="lane-power">${power}${resonating ? '<em class="resonance-tag">+3 resonance</em>' : ''}</span>
  </div>`;
}

export function cardBackHtml(small = false) {
  return `<div class="card-back${small ? ' small' : ''}"><span class="back-petal"></span><span class="back-moon">☾</span></div>`;
}

function lifeBadge(label, d, cls) {
  const pct = Math.max(0, Math.min(100, (d.life / START_LIFE) * 100));
  return `<div class="life-badge ${cls}">
    <span class="life-label">${label}</span>
    <span class="life-num">♥ ${d.life}</span>
    ${d.shield > 0 ? `<span class="shield-num" title="Shield absorbs damage">⛨ ${d.shield}</span>` : ''}
    <span class="life-bar"><i style="width:${pct}%"></i></span>
  </div>`;
}

function energyPips(d) {
  let pips = '';
  for (let i = 0; i < Math.max(d.maxEnergy, d.energy); i++) {
    pips += `<i class="pip${i < d.energy ? ' lit' : ''}"></i>`;
  }
  return `<span class="energy" title="Energy"><b>⚡ ${d.energy}/${d.maxEnergy}</b><span class="pips">${pips}</span></span>`;
}

function laneHtml(state, ui, laneIdx) {
  const lane = state.lanes[laneIdx];
  const youPower = lanePower(state, 'you', laneIdx);
  const foePower = lanePower(state, 'foe', laneIdx);
  const verdict = youPower === foePower ? 'even' : youPower > foePower ? 'you-ahead' : 'foe-ahead';
  const intentHere = ui.intent && ui.intent.lane === laneIdx && ui.screen === 'table';
  const playable = ui.selected !== null && ui.screen === 'table' && lane.you.length < 3;
  const emptySlots = (cards) => '<div class="lane-slot"></div>'.repeat(Math.max(0, 1 - cards.length));
  return `<section class="lane ${verdict}${playable ? ' playable' : ''}${ui.highlightLane === laneIdx ? ' resolving' : ''}"
      data-lane="${laneIdx}" aria-label="${LANE_NAMES[laneIdx]}">
    ${intentHere ? `<span class="intent-marker">${suitIcon(ui.intent.suit, 18)} Warden strikes here</span>` : ''}
    <div class="lane-side foe-side">${lane.foe.map((c) => laneCardHtml(state, 'foe', laneIdx, c, ui.justPlayedUid === c.uid)).join('')}${emptySlots(lane.foe)}</div>
    <div class="lane-mid">
      <span class="lane-total foe-total">${foePower}</span>
      <span class="lane-vs">${LANE_NAMES[laneIdx]} <kbd>${LANE_KEYS[laneIdx]}</kbd></span>
      <span class="lane-total you-total">${youPower}</span>
    </div>
    <div class="lane-side you-side">${lane.you.map((c) => laneCardHtml(state, 'you', laneIdx, c, ui.justPlayedUid === c.uid)).join('')}${emptySlots(lane.you)}</div>
  </section>`;
}

function intentBanner(state, ui) {
  if (ui.banner) return `<div class="intent-banner">${ui.banner}</div>`;
  if (ui.screen !== 'table') return '<div class="intent-banner dim">The Night Garden holds its breath…</div>';
  if (!ui.intent) return '<div class="intent-banner">☾ The Warden hesitates — no strong strike this round. Press your advantage!</div>';
  const suit = SUITS[ui.intent.suit];
  return `<div class="intent-banner">⚔ <b>Warden's intent:</b> strike <b>${LANE_NAMES[ui.intent.lane]}</b>
    with a <span style="color:${suit.color}">${suitIcon(ui.intent.suit, 18)} ${suit.label}</span> card (cost ${ui.intent.cost}).
    Out-power that lane, or concede it and win the other two.</div>`;
}

function titleOverlay() {
  const showcase = ['queen-of-eclipses', 'elder-treant', 'ember-wyrm', 'deep-current'];
  const fan = showcase.map((id, i) => {
    const def = cardById(id);
    const suit = SUITS[def.suit];
    return `<div class="card showcase-card" style="--suit:${suit.color};--suit-deep:${suit.deep};--tilt:${(i - 1.5) * 9}deg;--drop:${Math.abs(i - 1.5) * 13}px">
      ${costOrb(def)}<span class="card-suit">${suitIcon(def.suit, 26)}</span>
      <span class="card-art">${suitIcon(def.suit, 74)}<span class="art-ring"></span></span>
      <span class="card-name">${def.name}</span><span class="card-text">${def.text}</span>
      <span class="card-power"><small>POWER</small>${def.power}</span></div>`;
  }).join('');
  return `<div class="overlay title-overlay">
    <div class="title-fan">${fan}</div>
    <h1 class="game-title">MOONPETAL <span>DUEL</span></h1>
    <p class="tagline">A card duel in the Night Garden — read the Warden's intent, win the lanes, bloom.</p>
    <div class="how-to">
      <p><b>1 · Play</b> cards into the three lanes with your ⚡ energy (it grows every round).</p>
      <p><b>2 · Read</b> the Warden's telegraphed strike, then counter it — or concede and take two lanes.
        Initiative alternates each round: sometimes the Warden commits first, face up, and you answer.</p>
      <p><b>3 · Clash:</b> each lane's higher power deals the difference as damage. First to 0 ♥ falls.
        Same-suit <b>resonance</b>, shields, sparks and banners reward clever combinations.</p>
    </div>
    <button class="big-button" data-action="start">▶ &nbsp;Start the Duel</button>
    <p class="controls-line">Mouse: click a card, then a lane · Keys <kbd>1</kbd>–<kbd>7</kbd> select, <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> lanes,
      <kbd>Enter</kbd> end turn, <kbd>R</kbd> rematch, <kbd>M</kbd> sound</p>
  </div>`;
}

function endOverlay(state, ui) {
  const won = ui.screen === 'win';
  const petals = won
    ? Array.from({ length: 26 }, (_, i) =>
        `<i class="petal" style="--x:${(i * 37) % 100}%;--y:${(i * 29) % 88}%;--d:${(i % 7) * 0.45}s;--r:${(i * 53) % 360}deg;--s:${0.7 + (i % 4) * 0.22}"></i>`).join('')
    : '';
  return `<div class="overlay end-overlay ${won ? 'won' : 'lost'}">${petals}
    <div class="end-moon">${won ? '☾' : '☽'}</div>
    <h1 class="end-title">${won ? 'VICTORY' : 'DEFEAT'}</h1>
    <p class="tagline">${won
      ? 'The moonpetals bloom for you. The Warden bows beneath the garden gate.'
      : 'The petals close over the garden path. The Warden keeps the night — this time.'}</p>
    <div class="end-stats">
      <span>Your life <b>♥ ${Math.max(0, state.you.life)}</b></span>
      <span>Warden's life <b>♥ ${Math.max(0, state.foe.life)}</b></span>
      <span>Rounds <b>${state.turn}</b></span>
    </div>
    <button class="big-button" data-action="restart">↻ &nbsp;Rematch <kbd>R</kbd></button>
  </div>`;
}

/** Draw everything. ui: {screen, selected, intent, message, highlightLane, pops, muted} */
export function renderApp(root, state, ui) {
  const foeBacks = state.foe.hand.map(() => cardBackHtml(true)).join('');
  const hand = state.you.hand.map((card, i) => handCardHtml(card, {
    index: i,
    selected: ui.selected === i,
    affordable: state.you.energy >= card.def.cost,
  })).join('');
  const pops = (ui.pops ?? []).map((p) =>
    `<span class="pop ${p.cls}" style="left:${p.x}%;top:${p.y}%">${p.text}</span>`).join('');

  root.innerHTML = `
  <div class="table ${ui.screen !== 'table' ? 'behind-overlay' : ''}">
    <header class="foe-bar">
      <div class="duelist foe-id">
        <span class="avatar foe-avatar">☾</span>
        <span class="duelist-name">Warden of the Night Garden<small>your opponent · deck ${state.foe.deck.length}</small></span>
        ${lifeBadge('WARDEN', state.foe, 'foe-life')}
        ${energyPips(state.foe)}
      </div>
      <div class="foe-hand" aria-label="Warden's hand, ${state.foe.hand.length} cards">${foeBacks}
        <span class="foe-hand-count">${state.foe.hand.length} cards</span></div>
      <div class="turn-badge">ROUND<b>${state.turn}</b></div>
    </header>
    ${intentBanner(state, ui)}
    <main class="lanes">${[0, 1, 2].map((i) => laneHtml(state, ui, i)).join('')}</main>
    <p class="message" role="status">${ui.message ?? ''}</p>
    <footer class="player-bar">
      <div class="duelist you-id">
        <span class="avatar you-avatar">✿</span>
        <span class="duelist-name">You, the Petal Duelist<small>deck ${state.you.deck.length} · discard ${state.you.discard.length}</small></span>
        ${lifeBadge('YOU', state.you, 'you-life')}
        ${energyPips(state.you)}
      </div>
      <div class="hand${ui.dealing ? ' dealing' : ''}" aria-label="Your hand">${hand || '<span class="empty-hand">No cards in hand</span>'}</div>
      <div class="player-actions">
        <button class="end-turn" data-action="end-turn" ${ui.screen === 'table' && !ui.busy ? '' : 'disabled'}>End Turn ⏎</button>
        <button class="ghost-button" data-action="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
        <span class="controls-hint">Click card → lane · <kbd>1</kbd>–<kbd>7</kbd> · <kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd> · <kbd>Enter</kbd></span>
      </div>
    </footer>
    <div class="pops">${pops}</div>
  </div>
  ${ui.screen === 'title' ? titleOverlay() : ''}
  ${ui.screen === 'win' || ui.screen === 'loss' ? endOverlay(state, ui) : ''}`;
}
