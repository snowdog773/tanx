import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBSTACLES,
  TANK_HEIGHT,
  TANK_WIDTH,
} from "../shared/config";

type RespawnPlayer = {
  x: number;
  y: number;
  health: number;
};

export const INITIAL_SPAWN_POSITIONS = [
  { x: 300, y: 250 },
  { x: 2100, y: 250 },
  { x: 300, y: 1350 },
  { x: 2100, y: 1350 },
  { x: 1200, y: 250 },
  { x: 1200, y: 1350 },
  { x: 300, y: 800 },
  { x: 2100, y: 800 },
  { x: 1200, y: 800 },
  { x: 1700, y: 500 },
] as const;

const SPAWN_CLEARANCE = 180;
const RESPAWN_CLEARANCE = 100;

function isSafeSpawn(
  x: number,
  y: number,
  activePlayers: RespawnPlayer[],
  minimumDistance: number,
) {
  const left = x - TANK_WIDTH / 2;
  const top = y - TANK_HEIGHT / 2;
  const hitsObstacle = OBSTACLES.some((obstacle) =>
    left < obstacle.x + obstacle.width &&
    left + TANK_WIDTH > obstacle.x &&
    top < obstacle.y + obstacle.height &&
    top + TANK_HEIGHT > obstacle.y
  );
  const isTooClose = activePlayers.some((player) =>
    Math.hypot(player.x - x, player.y - y) < minimumDistance ||
    (Math.abs(player.x - x) < TANK_WIDTH && Math.abs(player.y - y) < TANK_HEIGHT)
  );
  return !hitsObstacle && !isTooClose;
}

export function chooseInitialSpawnPosition(
  players: Iterable<RespawnPlayer>,
  random: () => number = Math.random,
) {
  const activePlayers = [...players].filter((player) => player.health > 0);
  for (const spawn of INITIAL_SPAWN_POSITIONS) {
    if (isSafeSpawn(spawn.x, spawn.y, activePlayers, SPAWN_CLEARANCE)) return spawn;
  }
  return chooseRespawnPosition(activePlayers, random, SPAWN_CLEARANCE);
}

export function chooseRespawnPosition(
  players: Iterable<RespawnPlayer>,
  random: () => number = Math.random,
  minimumDistance = RESPAWN_CLEARANCE,
) {
  const activePlayers = [...players].filter((player) => player.health > 0);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const x = TANK_WIDTH / 2 + random() * (ARENA_WIDTH - TANK_WIDTH);
    const y = TANK_HEIGHT / 2 + random() * (ARENA_HEIGHT - TANK_HEIGHT);
    if (isSafeSpawn(x, y, activePlayers, minimumDistance)) return { x, y };
  }

  for (let y = TANK_HEIGHT / 2; y <= ARENA_HEIGHT - TANK_HEIGHT / 2; y += TANK_HEIGHT) {
    for (let x = TANK_WIDTH / 2; x <= ARENA_WIDTH - TANK_WIDTH / 2; x += TANK_WIDTH) {
      if (isSafeSpawn(x, y, activePlayers, minimumDistance)) return { x, y };
    }
  }

  throw new Error("Could not find a safe respawn position.");
}
