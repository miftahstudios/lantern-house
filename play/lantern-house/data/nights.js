// Night tuning table. Everything about a night that is not a shadow route lives here.
//
// Oil economy (Night 1 tuning):
//   base room light ....... 1 unit, always on
//   watch-mirrors panel ... 1 unit while it is up
//   each closed door ...... 1 unit while it is shut
//   1% of the flask drains every 7.7 seconds per usage unit
//   a night is 6 hours at 60 real seconds per hour = 360 seconds
//
// The clock runs on fixed 1/50 s ticks, so 7.7 s = 385 ticks and 1% of oil is
// exactly 385 tick-units. That keeps the oil maths exact and repeatable.

const TICKS_PER_SECOND = 50;
const DRAIN_SECONDS_PER_PERCENT = 7.7;

export const NIGHT_TUNING = {
  hours: 6,
  secondsPerHour: 60,
  ticksPerSecond: TICKS_PER_SECOND,
  drainSecondsPerPercent: DRAIN_SECONDS_PER_PERCENT,
  oilTicksPerPercent: Math.round(DRAIN_SECONDS_PER_PERCENT * TICKS_PER_SECOND),
  oilFullPercent: 100,
  usage: { room: 1, mirrors: 1, door: 1 },
  doorLampSeconds: 2.6,
  // A shadow that gets in while the mirrors are up waits for them to come down.
  // After this long it pulls the panel down itself, so hiding there never works.
  panelLimitSeconds: 8,
  // The dark beat once the flask is empty, in seconds after the lamps die.
  oilOut: { chimesAt: [1.2, 3.1, 4.8, 6.2], scareAt: 7.4 },
  // Static on a mirror view when a shadow moves in or out of that room. The
  // burst can still be caught for a few seconds if the panel was down.
  staticBurst: { seconds: 0.8, catchSeconds: 4 },
};

// First-hour hints: mirrors, doors, door lamps, oil. Each shows for HINT_SECONDS
// and the last one is gone before 1 AM. Nights 2 to 5 have none.
export const HINT_SECONDS = 9;

const HINTS_NIGHT_1 = [
  { at: 1, text: 'You are the lantern keeper. Keep any lamp lit until dawn.' },
  { at: 7, text: 'MIRRORS (Space) show the outer rooms. Shadows creep toward the lamp room.' },
  { at: 16, text: 'DOOR (A west, D east) slides a door shut. A shut door costs oil.' },
  { at: 27, text: 'LAMP (Q west, E east) flashes the light beside a door. Flashes are free.' },
  { at: 38, text: 'The flask is your only oil. The more bars lit on the gauge, the faster it burns.' },
  { at: 49, text: 'Dawn comes at 6 AM. If a lamp still burns then, the night is won.' },
];

export const NIGHTS = [
  {
    id: 1,
    name: 'Night 1',
    oil: 100,
    activity: { tall: 1, wide: 0, veiled: 0, keepers: 0 },
    subtitle: 'The Tall One is awake.',
    hints: HINTS_NIGHT_1,
  },
  {
    id: 2,
    name: 'Night 2',
    oil: 100,
    activity: { tall: 2, wide: 1, veiled: 0, keepers: 0 },
    subtitle: 'Something wide walks the east side now.',
    hints: [],
  },
  {
    id: 3,
    name: 'Night 3',
    oil: 100,
    activity: { tall: 3, wide: 2, veiled: 1, keepers: 0 },
    subtitle: 'The curtain in the alcove is moving.',
    hints: [],
  },
  {
    id: 4,
    name: 'Night 4',
    oil: 100,
    activity: { tall: 4, wide: 4, veiled: 3, keepers: 3 },
    subtitle: 'All four are awake, and faster.',
    hints: [],
  },
  {
    id: 5,
    name: 'Night 5',
    oil: 90,
    activity: { tall: 5, wide: 5, veiled: 5, keepers: 5 },
    subtitle: 'The last night of the storm. The flask is not full.',
    hints: [],
  },
];

export const LONG_NIGHT = {
  id: 6,
  name: 'The Long Night',
  oil: 100,
  subtitle: 'Set each shadow yourself. The flask is full and the storm is long.',
  minActivity: 0,
  maxActivity: 5,
};
