// The four shadows: fixed routes, fixed opportunity timers, no dice.
// Each has five authored tuning levels. Level 1 is its first active night and
// level 5 is its Night 5 tuning; the Long Night sliders pick a level per shadow.
//
// All times are in seconds and converted to whole ticks by the engine.

export const SHADOW_ORDER = ['tall', 'wide', 'veiled', 'keepers'];

export const SHADOWS = {
  tall: {
    id: 'tall',
    name: 'The Tall One',
    kind: 'walker',
    route: [
      { room: 'store' },
      { room: 'workbench' },
      { room: 'westPassage', via: 'oilStore' },
      { room: 'westCorner' },
      { room: 'westDoor' },
    ],
    doorSide: 'west',
    retreatIndex: 2,
    levels: {
      1: { opportunity: 5.0, grace: 2.4, knockWait: 7.0 },
      2: { opportunity: 4.6, grace: 2.3, knockWait: 6.8 },
      3: { opportunity: 4.2, grace: 2.2, knockWait: 6.5 },
      4: { opportunity: 3.8, grace: 2.1, knockWait: 6.2 },
      5: { opportunity: 3.3, grace: 2.0, knockWait: 6.0 },
    },
  },
  wide: {
    id: 'wide',
    name: 'The Wide One',
    kind: 'walker',
    route: [
      { room: 'store' },
      { room: 'glazing' },
      { room: 'eastPassage', via: 'oilStore' },
      { room: 'eastCorner' },
      { room: 'eastDoor' },
    ],
    doorSide: 'east',
    retreatIndex: 2,
    lingerRoom: 'eastCorner',
    lingerCycles: 2,
    levels: {
      1: { opportunity: 6.0, grace: 2.6, knockWait: 7.0 },
      2: { opportunity: 5.6, grace: 2.5, knockWait: 7.0 },
      3: { opportunity: 5.1, grace: 2.4, knockWait: 6.8 },
      4: { opportunity: 4.6, grace: 2.3, knockWait: 6.5 },
      5: { opportunity: 4.0, grace: 2.2, knockWait: 6.2 },
    },
  },
  veiled: {
    id: 'veiled',
    name: 'The Veiled One',
    kind: 'veiled',
    room: 'curtain',
    doorSide: 'west',
    dashRoom: 'westPassage',
    // A shut door stops the dash, but the hit always costs this much oil.
    blockedOilPercent: 3,
    // Each stage advances on its own timer. Watching the alcove freezes the
    // timer and keeps it frozen for `watchedHold` seconds after the mirror closes.
    watchedHold: 5.0,
    stages: 4,
    levels: {
      1: { stageSeconds: 30.0, dash: 3.6 },
      2: { stageSeconds: 26.0, dash: 3.6 },
      3: { stageSeconds: 22.0, dash: 3.4 },
      4: { stageSeconds: 18.0, dash: 3.3 },
      5: { stageSeconds: 14.0, dash: 3.2 },
    },
  },
  keepers: {
    id: 'keepers',
    name: "The Keeper's Shadow",
    kind: 'keeper',
    route: [
      { room: 'store' },
      { room: 'glazing' },
      { room: 'eastPassage' },
      { room: 'eastCorner' },
      { room: 'eastDoor' },
    ],
    doorSide: 'east',
    retreatIndex: 2,
    // It may only move while the watch-mirrors panel is down.
    movesOnlyWhenMirrorsDown: true,
    levels: {
      1: { opportunity: 6.5, enter: 4.0, knockWait: 7.0 },
      2: { opportunity: 5.8, enter: 3.6, knockWait: 7.0 },
      3: { opportunity: 5.2, enter: 3.2, knockWait: 6.5 },
      4: { opportunity: 4.6, enter: 2.8, knockWait: 6.0 },
      5: { opportunity: 3.8, enter: 2.4, knockWait: 6.0 },
    },
  },
};
