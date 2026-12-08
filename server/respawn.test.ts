import test from "node:test";
import assert from "node:assert/strict";
import { chooseRespawnPosition } from "./respawn";

test("respawns randomly without placing a tank in an obstacle or another living tank", () => {
  const players = [
    { x: 500, y: 300, health: 100 },
    { x: 350, y: 300, health: 0 },
  ];
  const values = [0.5, 0.5, 0.3, 0.3];
  const spawn = chooseRespawnPosition(players, () => values.shift() ?? 0.3);

  assert.deepEqual(spawn, { x: 308, y: 186 });
});

test("uses a safe fallback search if random candidates keep landing in obstacles", () => {
  let useObstacleX = true;
  const spawn = chooseRespawnPosition([], () => {
    if (useObstacleX) {
      useObstacleX = false;
      return 0.08;
    }
    useObstacleX = true;
    return 0.35;
  });

  assert.deepEqual(spawn, { x: 20, y: 15 });
  assert.ok(spawn.x >= 20 && spawn.x <= 980);
  assert.ok(spawn.y >= 15 && spawn.y <= 585);
});
