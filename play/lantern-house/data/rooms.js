// The room map of the lantern house.
// Each room carries its name, its place on the watch-mirrors map, and the spots
// where a shadow silhouette stands in that room's still view.
//
// The Oil Store has no mirror on purpose: it is audio only. Shadows pass through
// it between the hall and the passages, and that is when its pots clatter.

export const ROOMS = [
  {
    id: 'store',
    name: 'Store Room',
    note: 'Where the shadows get in.',
    mirror: true,
    map: { col: 2, row: 1, span: 2 },
    palette: { wall: '#2b2119', floor: '#1a1410', warm: '#4b3624' },
    spots: {
      tall: { x: 0.36, y: 0.79, s: 1.05 },
      wide: { x: 0.58, y: 0.81, s: 0.95 },
      keepers: { x: 0.74, y: 0.8, s: 0.72 },
    },
  },
  {
    id: 'workbench',
    name: 'Workbench Hall',
    note: 'Paper, glue, wire. Nobody here.',
    mirror: true,
    map: { col: 1, row: 2 },
    palette: { wall: '#29201a', floor: '#191410', warm: '#453222' },
    spots: {
      tall: { x: 0.44, y: 0.78, s: 1.02 },
      wide: { x: 0.66, y: 0.82, s: 0.9 },
      keepers: { x: 0.3, y: 0.79, s: 0.7 },
    },
  },
  {
    id: 'glazing',
    name: 'Glazing Room',
    note: 'Glass panes stacked and drying.',
    mirror: true,
    map: { col: 4, row: 2 },
    palette: { wall: '#242322', floor: '#191918', warm: '#3c3a33' },
    spots: {
      tall: { x: 0.3, y: 0.79, s: 1.02 },
      wide: { x: 0.52, y: 0.82, s: 0.92 },
      keepers: { x: 0.7, y: 0.8, s: 0.7 },
    },
  },
  {
    id: 'westPassage',
    name: 'West Passage',
    note: 'Draughty boards, cold stone under.',
    mirror: true,
    map: { col: 1, row: 3 },
    palette: { wall: '#231d19', floor: '#161311', warm: '#3d2f23' },
    spots: {
      tall: { x: 0.48, y: 0.77, s: 1.08 },
      wide: { x: 0.68, y: 0.82, s: 0.95 },
      keepers: { x: 0.34, y: 0.79, s: 0.72 },
    },
  },
  {
    id: 'eastPassage',
    name: 'East Passage',
    note: 'The long way around the house.',
    mirror: true,
    map: { col: 4, row: 3 },
    palette: { wall: '#221e1b', floor: '#151312', warm: '#3b2f24' },
    spots: {
      tall: { x: 0.5, y: 0.78, s: 1.05 },
      wide: { x: 0.32, y: 0.82, s: 0.95 },
      keepers: { x: 0.66, y: 0.8, s: 0.72 },
    },
  },
  {
    id: 'curtain',
    name: 'Curtain Alcove',
    note: 'The festival curtain is stored here.',
    mirror: true,
    map: { col: 1, row: 4 },
    palette: { wall: '#2a2018', floor: '#191310', warm: '#4a3423' },
    spots: {
      veiled: { x: 0.5, y: 0.82, s: 1.1 },
    },
  },
  {
    id: 'westCorner',
    name: 'West Corner',
    note: 'Crates stacked to the ceiling.',
    mirror: true,
    map: { col: 2, row: 4 },
    palette: { wall: '#261f1a', floor: '#181410', warm: '#42301f' },
    spots: {
      tall: { x: 0.4, y: 0.8, s: 1.05 },
      wide: { x: 0.62, y: 0.83, s: 0.9 },
      keepers: { x: 0.24, y: 0.8, s: 0.72 },
    },
  },
  {
    id: 'eastCorner',
    name: 'East Corner',
    note: 'The door to the lamp room is close.',
    mirror: true,
    map: { col: 3, row: 4 },
    palette: { wall: '#251e1a', floor: '#171310', warm: '#41301f' },
    spots: {
      tall: { x: 0.56, y: 0.79, s: 1.05 },
      wide: { x: 0.5, y: 0.83, s: 0.92 },
      // Far back, small, at the end of the passage that opens behind the corner.
      keepers: { x: 0.206, y: 0.742, s: 0.46 },
    },
  },
  {
    id: 'oilStore',
    name: 'Oil Store',
    note: 'No mirror. Listen for the pots.',
    mirror: false,
    map: { col: 3, row: 3 },
    palette: { wall: '#241c16', floor: '#171210', warm: '#4a3423' },
    spots: {},
  },
  {
    id: 'lampRoom',
    name: 'Lamp Room',
    note: 'You are here. One flask, two doors.',
    mirror: false,
    map: { col: 2, row: 5, span: 2 },
    palette: { wall: '#2d2419', floor: '#1d1712', warm: '#5a4026' },
    spots: {},
  },
];

export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((room) => [room.id, room]));
export const MIRROR_ROOM_IDS = ROOMS.filter((room) => room.mirror).map((room) => room.id);
export const MIRROR_ROOMS = new Set(MIRROR_ROOM_IDS);
