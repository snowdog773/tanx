export const ARENA_WIDTH = 1000;
export const ARENA_HEIGHT = 600;
export const TANK_WIDTH = 40;
export const TANK_HEIGHT = 30;
export const STANDARD_LOBBY_CAPACITY = 4;
export const MIN_PRIVATE_LOBBY_CAPACITY = 2;
export const MAX_PRIVATE_LOBBY_CAPACITY = 10;
export const MACHINE_GUN_CAPACITY = 100;

export const OBSTACLES = [
  { x: TANK_WIDTH * 2, y: TANK_WIDTH * 2, width: TANK_WIDTH, height: ARENA_HEIGHT - TANK_WIDTH * 4 },
  { x: ARENA_WIDTH - TANK_WIDTH * 3, y: TANK_WIDTH * 2, width: TANK_WIDTH, height: ARENA_HEIGHT - TANK_WIDTH * 4 },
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
