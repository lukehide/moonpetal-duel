// input.js — mouse and keyboard, translated into four intents for main.js:
// pick a hand card, pick a lane, press a named action, or a raw key.

export function bindInput(root, handlers) {
  root.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]');
    if (action) { handlers.onAction(action.dataset.action); return; }
    const handCard = event.target.closest('[data-hand]');
    if (handCard) { handlers.onHand(Number(handCard.dataset.hand)); return; }
    const lane = event.target.closest('[data-lane]');
    if (lane) handlers.onLane(Number(lane.dataset.lane));
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '7') { handlers.onHand(Number(key) - 1); return; }
    const laneKeys = { q: 0, w: 1, e: 2 };
    if (key in laneKeys) { handlers.onLane(laneKeys[key]); return; }
    if (key === 'enter' || key === ' ') { event.preventDefault(); handlers.onAction('confirm'); return; }
    if (key === 'r') { handlers.onAction('restart'); return; }
    if (key === 'm') { handlers.onAction('mute'); return; }
    if (key === 'escape') handlers.onAction('deselect');
  });
}
