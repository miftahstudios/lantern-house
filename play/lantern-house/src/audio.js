// Game sounds: one WebAudio synth kit, mapped from simulation events.
import { AudioKit } from '../../shared/audio.js';
import { SCARES } from '../data/scares.js';

export class GameAudio {
  constructor() {
    this.kit = new AudioKit();
    this.inNight = false;
  }

  get muted() {
    return this.kit.isMuted;
  }

  unlock() {
    this.kit.unlock();
  }

  startNight() {
    this.kit.unlock();
    this.inNight = true;
    this.kit.ambience(true);
  }

  // The scare timeline hands its cues to these.
  scareCue(name, scare) {
    if (name === 'chime') this.kit.play('chime', { held: true });
    if (name === 'sting') {
      this.kit.cutBus('chimes');
      this.kit.play('sting', { pitch: SCARES[scare.shadow].pitch, volume: scare.volume });
    }
  }

  stopScare() {
    this.kit.cutBus('chimes');
    this.kit.cutBus('scares');
  }

  setPaused(paused) {
    this.kit.hold(paused);
  }

  stopNight() {
    this.inNight = false;
    this.kit.ambience(false);
  }

  toggleMute() {
    const muted = this.kit.toggleMuted();
    if (muted) this.kit.ambience(false);
    else if (this.inNight) this.kit.ambience(true);
    return muted;
  }

  handle(events) {
    for (const event of events) this.play(event);
  }

  play(event) {
    switch (event.type) {
      case 'clatter':
        this.kit.play('clatter');
        break;
      case 'steps':
      case 'dashStart':
        this.kit.play('steps');
        break;
      case 'door':
        this.kit.play('doorSlide');
        break;
      case 'knock':
        this.kit.play(event.heavy ? 'heavyKnock' : 'knock');
        break;
      case 'heavyKnock':
        this.kit.play('heavyKnock');
        break;
      case 'chime':
        this.kit.play('chime', { soft: event.soft });
        break;
      case 'lamp':
        this.kit.play('lamp');
        break;
      case 'dawn':
        this.kit.play('dawn');
        break;
      case 'mirrors':
        this.kit.play('select');
        break;
      case 'mirrorSelect':
        this.kit.play('click');
        break;
      case 'powerOut':
        this.kit.play('doorSlide');
        this.kit.play('doorSlide');
        break;
      case 'veilStage':
        this.kit.play('click');
        break;
      default:
        break;
    }
  }
}
