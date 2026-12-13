// Settings: sound, and how strong the lost-night scare is.
import { el, clear } from '../../../shared/dom.js';
import { SCARE_MODES } from '../../data/scares.js';

const SCARE_NOTES = {
  full: 'When a shadow gets in, it rushes at the screen with a loud, sudden sound.',
  reduced: 'The shadow comes more slowly, nothing shakes, and the sound is half as loud.',
};

export function showSettings(host, { muted, mode, onMute, onMode, onBack }) {
  clear(host);
  host.hidden = false;
  host.className = 'overlay';

  const choice = (label, pressed, onClick) =>
    el('button', {
      type: 'button',
      class: `btn${pressed ? ' primary' : ''}`,
      'aria-pressed': String(pressed),
      text: label,
      onClick,
    });

  host.append(
    el('div', { class: 'card settings' }, [
      el('h2', { text: 'Settings' }),
      el('div', { class: 'setting' }, [
        el('span', { class: 'setting-name', text: 'Sound' }),
        el('div', { class: 'setting-choices' }, [
          choice('ON', !muted, () => muted && onMute()),
          choice('OFF', muted, () => !muted && onMute()),
        ]),
      ]),
      el('div', { class: 'setting' }, [
        el('span', { class: 'setting-name', text: 'Scares' }),
        el(
          'div',
          { class: 'setting-choices' },
          Object.entries(SCARE_MODES).map(([id, { label }]) => choice(label, id === mode, () => onMode(id))),
        ),
      ]),
      el('p', { text: SCARE_NOTES[mode] }),
      el('div', { class: 'buttons' }, [
        el('button', { type: 'button', class: 'btn', text: 'BACK', onClick: onBack }),
      ]),
    ]),
  );
}
