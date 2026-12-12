'use strict';

const body = document.body;
let cleanup;
function triggerFeedback(effect) {
  clearTimeout(cleanup);
  body.classList.remove('fx-wave', 'fx-confirm', 'fx-scan');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (effect === 'scan') {
    document.querySelectorAll('#tickets .ticket').forEach((row, i) => row.style.setProperty('--row', String(i)));
  }
  // Restart the effect if the visitor runs another case while it is playing.
  void body.offsetWidth;
  body.classList.add('fx-' + effect);
  cleanup = setTimeout(() => body.classList.remove('fx-' + effect), 1100);
}
document.getElementById('generate')?.addEventListener('click', () => triggerFeedback('wave'));
document.getElementById('ticket')?.addEventListener('submit', () => {
  if (document.getElementById('status').classList.contains('ok')) triggerFeedback('confirm');
});
document.getElementById('analyze')?.addEventListener('click', () => triggerFeedback('scan'));
for (const pick of document.querySelectorAll('[data-pick]')) {
  pick.addEventListener('click', () => triggerFeedback('scan'));
}
