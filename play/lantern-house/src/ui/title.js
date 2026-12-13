// Title screen: pick an unlocked night, or the Long Night.
import { el, clear } from '../../../shared/dom.js';
import { NIGHTS } from '../../data/nights.js';
import { highestUnlocked, longNightUnlocked } from '../progress.js';

export function showTitle(host, options) {
  const { progress, onNight, onLong, onMute, onSettings, muted } = options;
  const unlocked = highestUnlocked(progress);
  const longOpen = longNightUnlocked(progress);

  clear(host);
  host.hidden = false;
  host.className = 'overlay';

  const list = el('div', { class: 'night-list' });
  for (const night of NIGHTS) {
    const survived = progress.survived.includes(night.id);
    const open = night.id <= unlocked;
    const button = el('button', { type: 'button', class: `night-btn${survived ? ' survived' : ''}` }, [
      el('span', { class: 'num', text: `NIGHT ${night.id}` }),
      el('span', {
        class: 'note',
        text: survived ? 'survived' : open ? 'open' : 'locked',
      }),
    ]);
    button.disabled = !open;
    if (open) {
      button.addEventListener('click', () => {
        button.blur();
        onNight(night.id);
      });
    }
    list.append(button);
  }

  const longBtn = el('button', {
    type: 'button',
    class: 'btn long-btn',
    text: longOpen
      ? `THE LONG NIGHT${progress.longNightBest ? `  ·  best ${progress.longNightBest}% left` : ''}`
      : 'THE LONG NIGHT  ·  locked',
  });
  longBtn.disabled = !longOpen;
  if (longOpen) {
    longBtn.addEventListener('click', () => {
      longBtn.blur();
      onLong();
    });
  }

  const muteBtn = el('button', {
    type: 'button',
    class: 'btn',
    text: muted ? 'SOUND OFF' : 'SOUND ON',
  });
  muteBtn.addEventListener('click', () => {
    muteBtn.blur();
    onMute();
  });

  const settingsBtn = el('button', { type: 'button', class: 'btn', text: 'SETTINGS', onClick: onSettings });

  // Two blocks: one above the other, or side by side on a short screen.
  const card = el('div', { class: 'card title' }, [
    el('div', {}, [
      el('div', { class: 'kicker', text: 'A NIGHT-WATCH SURVIVAL' }),
      el('h1', { text: 'Five Nights at the Lantern House' }),
      el('p', {
        text: 'A storm has cut the power for a week. You are the night keeper of the lantern house, where the town festival lanterns are stored. Shadows come in from the dark outer rooms and work their way toward the lamp room to blow the lamps out.',
      }),
      el('p', {
        text: 'Keep one lamp lit until dawn. You have one flask of oil and two doors.',
      }),
    ]),
    el('div', { class: 'title-picks' }, [
      el('div', { class: 'kicker', text: 'CHOOSE A NIGHT' }),
      list,
      longBtn,
      el('p', {
        class: 'keys',
        text: 'A / D or arrows: doors.  Q / E: door lamps.  Space or S: mirrors.  M: mute.  P: pause.',
      }),
      el('div', { class: 'buttons' }, [muteBtn, settingsBtn]),
    ]),
  ]);

  host.append(card);
}
