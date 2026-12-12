// The Long Night: one activity slider per shadow, flask fixed at 100%.
import { el, clear } from '../../../shared/dom.js';
import { SHADOWS, SHADOW_ORDER } from '../../data/shadows.js';

export function showLongNight(host, options) {
  const { activity, best, onStart, onBack } = options;
  const values = { ...activity };

  clear(host);
  host.hidden = false;
  host.className = 'overlay';

  const rows = el('div', { class: 'slider-rows' });
  for (const id of SHADOW_ORDER) {
    const shadow = SHADOWS[id];
    const output = el('output', { text: label(values[id] || 0) });
    const input = el('input', {
      type: 'range',
      min: '0',
      max: '5',
      step: '1',
      value: String(values[id] || 0),
      'aria-label': `${shadow.name} activity`,
    });
    input.addEventListener('input', () => {
      values[id] = Number(input.value);
      output.textContent = label(values[id]);
    });
    rows.append(el('div', { class: 'slider-row' }, [el('label', { text: shadow.name }), input, output]));
  }

  const startBtn = el('button', { type: 'button', class: 'btn primary', text: 'START THE LONG NIGHT' });
  startBtn.addEventListener('click', () => {
    startBtn.blur();
    onStart({ ...values });
  });

  const backBtn = el('button', { type: 'button', class: 'btn', text: 'BACK' });
  backBtn.addEventListener('click', () => {
    backBtn.blur();
    onBack();
  });

  const card = el('div', { class: 'card' }, [
    el('div', { class: 'kicker', text: 'UNLOCKED BY SURVIVING NIGHT 5' }),
    el('h2', { text: 'The Long Night' }),
    el('p', {
      text: 'Set each shadow yourself. 0 puts it to sleep. 1 to 5 uses its Night 1 to Night 5 tuning. The flask is full and the night still ends at 6 AM.',
    }),
    rows,
    el('div', { class: 'buttons' }, [startBtn, backBtn]),
    best ? el('p', { class: 'kicker', text: `BEST SO FAR: ${best}% OIL LEFT` }) : null,
  ]);

  host.append(card);
}

function label(value) {
  if (!value) return 'asleep';
  return `level ${value}`;
}
