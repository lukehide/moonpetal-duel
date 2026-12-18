# Moonpetal Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/lukehide/moonpetal-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/lukehide/moonpetal-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A card duel in the Night Garden. You face the Warden across three lanes;
every round you play cards first, the Warden answers, and then each lane
clashes — the higher power deals the difference as damage. First duelist
to 0 life falls beneath the petals.

## How to play

- Both duelists start at **30 life** with a 24-card deck and a 5-card hand.
- **Energy** refills each round and grows by 1 (3 → 8). Cards cost 1–6.
- Play cards into the three **lanes** (up to 3 per lane), then end your turn.
- The **Warden's intent** is telegraphed before you commit: which lane it
  means to strike, and with which suit. Out-power that lane, or concede it
  and take the other two.
- **Initiative alternates** each round: on even rounds the Warden commits
  first, face up, and you answer with full information.
- Four suits, told apart by colour and shape: **Moon** (violet crescent,
  shields and foresight), **Leaf** (green, healing and banners),
  **Flame** (orange, raw power and sparks), **Tide** (cyan, energy and cards).
- Effects: shield, draw, heal, spark (direct damage), banner (+1 to all
  your held lanes), bloom (+1 energy), and **resonance** (+3 power while a
  same-suit ally stands in another lane).
- You draw 2 cards a round. An empty deck means growing **fatigue** damage,
  so the duel always ends.

## Controls

- Mouse: click a card, then click a lane. **End Turn** button to pass.
- Keyboard: `1`–`7` select a card, `Q`/`W`/`E` play into a lane,
  `Enter` ends the turn (or starts/rematches), `R` rematch, `M` sound on/off.

## Run it

```sh
node serve.ts            # then open http://localhost:8080/
```

Any static file server pointed at `game/` works too; the game makes no
network requests and loads nothing from outside `game/`.

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

Auto-play balance test (greedy player vs the Warden, 200 duels):

```sh
node test/autoplay.mjs
```

## Layout

- `game/index.html` — the page
- `game/css/table.css` — the Night Garden table and cards
- `game/js/cards.js` — suits, the 16-card pool, deck recipe
- `game/js/state.js` — pure rules (no DOM; Node can auto-play it)
- `game/js/ai.js` — the Warden: telegraphed intent + greedy lane evaluation
- `game/js/render.js` — draws the table, hands, lanes and overlays
- `game/js/input.js` — mouse/keyboard intents
- `game/js/audio.js` — synthesized WebAudio chimes (no sound files)
- `game/js/main.js` — boot, turn flow, `?shot=` screenshot scenes
- `main.ts` — hand-in program; `vendor/makefun-game.ts` — kit library
- `screenshots/` — 1-table (cover), 2-title, 3-win, 4-loss
