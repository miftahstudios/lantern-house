// Plain cards: dawn, lamps out, paused. Words only; the scare itself is drawn in render/scare.js.
import { el, clear } from '../../../shared/dom.js';

export function hideCard(host) {
  host.hidden = true;
  host.className = 'overlay';
  clear(host);
}

export function showCard(host, config) {
  clear(host);
  host.hidden = false;
  host.className = `overlay ${config.tone || ''}`.trim();

  const card = el('div', { class: `card ${config.tone || ''}`.trim() });
  if (config.kicker) card.append(el('div', { class: 'kicker', text: config.kicker }));
  card.append(el(config.titleTag || 'h2', { text: config.title }));

  for (const line of config.lines || []) {
    const entry = typeof line === 'string' ? { text: line } : line;
    card.append(el('p', { class: entry.strong ? 'strong' : null, text: entry.text }));
  }

  if (config.stats && config.stats.length) {
    const row = el('div', { class: 'stat-row' });
    for (const stat of config.stats) {
      row.append(
        el('div', { class: 'stat' }, [
          el('span', { text: stat.label }),
          el('strong', { text: stat.value }),
        ]),
      );
    }
    card.append(row);
  }

  if (config.buttons && config.buttons.length) {
    const row = el('div', { class: 'buttons' });
    for (const button of config.buttons) {
      const node = el('button', {
        type: 'button',
        class: `btn${button.primary ? ' primary' : ''}`,
        text: button.label,
      });
      if (button.disabled) node.disabled = true;
      if (button.onClick) {
        node.addEventListener('click', () => {
          node.blur();
          button.onClick();
        });
      }
      row.append(node);
    }
    card.append(row);
  }

  if (config.footer) card.append(el('p', { class: 'kicker', text: config.footer }));

  host.append(card);
  return card;
}
