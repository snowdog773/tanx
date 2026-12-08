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

export function chooseRespawnPosition(
  players: Iterable<RespawnPlayer>,
  random: () => number = Math.random,
) {
  const activePlayers = [...players].filter((player) => player.health > 0);

  const isSafe = (x: number, y: number) => {
    const left = x - TANK_WIDTH / 2;
    const top = y - TANK_HEIGHT / 2;
    const hitsObstacle = OBSTACLES.some((obstacle) =>
      left < obstacle.x + obstacle.width &&
      left + TANK_WIDTH > obstacle.x &&
      top < obstacle.y + obstacle.height &&
      top + TANK_HEIGHT > obstacle.y
    );
    const overlapsPlayer = activePlayers.some((player) =>
      Math.abs(player.x - x) < TANK_WIDTH &&
      Math.abs(player.y - y) < TANK_HEIGHT
    );
    return !hitsObstacle && !overlapsPlayer;
  };

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const x = TANK_WIDTH / 2 + random() * (ARENA_WIDTH - TANK_WIDTH);
    const y = TANK_HEIGHT / 2 + random() * (ARENA_HEIGHT - TANK_HEIGHT);
    if (isSafe(x, y)) return { x, y };
  }

  for (let y = TANK_HEIGHT / 2; y <= ARENA_HEIGHT - TANK_HEIGHT / 2; y += TANK_HEIGHT) {
    for (let x = TANK_WIDTH / 2; x <= ARENA_WIDTH - TANK_WIDTH / 2; x += TANK_WIDTH) {
      if (isSafe(x, y)) return { x, y };
    }
  }

  throw new Error("Could not find a safe respawn position.");
}
