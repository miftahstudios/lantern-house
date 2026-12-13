// The lost-night scare, as a fixed timeline in seconds. Nothing here is random.
//
//   lead  ... the Keeper's Shadow only: the lamps are out and its chime begins
//   lunge ... the shadow comes from its doorway until it fills the screen
//   hold  ... it fills the screen
//   black ... a black frame, and then the "lamps have gone out" card
//
// The scare is speed, size, sound and the dark. The shadows have no faces.

export const SCARE_MODES = {
  full: { label: 'FULL', lunge: 0.35, shake: true, volume: 1 },
  reduced: { label: 'REDUCED', lunge: 0.6, shake: false, volume: 0.5 },
};

export const SCARE_TIMES = {
  lampsDie: 0.12,
  hold: 0.25,
  black: 0.5,
};

// side: the doorway it comes from. lead: seconds of dark before it is there.
// pitch: the lowest note of the harsh hit, in hertz.
export const SCARES = {
  tall: { side: 'west', lead: 0, pitch: 277 },
  wide: { side: 'east', lead: 0, pitch: 147 },
  veiled: { side: 'west', lead: 0, pitch: 233 },
  keepers: { side: 'east', lead: 0.2, pitch: 185 },
};
