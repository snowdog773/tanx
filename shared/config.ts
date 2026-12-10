export const ARENA_WIDTH = 2400;
export const ARENA_HEIGHT = 1600;
export const VIEWPORT_WIDTH = 1000;
export const VIEWPORT_HEIGHT = 600;
export const TANK_WIDTH = 40;
export const TANK_HEIGHT = 30;
export const STANDARD_LOBBY_CAPACITY = 4;
export const MIN_PRIVATE_LOBBY_CAPACITY = 2;
export const MAX_PRIVATE_LOBBY_CAPACITY = 10;
export const MACHINE_GUN_CAPACITY = 100;

export const OBSTACLES = [
  { x: TANK_WIDTH * 2, y: TANK_WIDTH * 2, width: TANK_WIDTH, height: ARENA_HEIGHT - TANK_WIDTH * 4 },
  { x: ARENA_WIDTH - TANK_WIDTH * 3, y: TANK_WIDTH * 2, width: TANK_WIDTH, height: ARENA_HEIGHT - TANK_WIDTH * 4 },
  { x: 900, y: 500, width: 160, height: 240 },
  { x: 1250, y: 260, width: 280, height: 70 },
  { x: 1650, y: 800, width: 100, height: 300 },
  { x: 450, y: 1150, width: 320, height: 80 },
  { x: 1950, y: 300, width: 90, height: 260 },
  { x: 1900, y: 1290, width: 280, height: 90 },
];

export const PLAYER_COLORS = [
  "#39a852",
  "#d44b42",
  "#4388d1",
  "#d5a82f",
  "#a56bd1",
  "#36aeb0",
  "#df7540",
  "#d45d91",
];
