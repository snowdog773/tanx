import test from "node:test";
import assert from "node:assert/strict";
import {
  chooseInitialSpawnPosition,
  chooseRespawnPosition,
  INITIAL_SPAWN_POSITIONS,
} from "./respawn";

test("initial spawns use distant free positions", () => {
  const first = chooseInitialSpawnPosition([]);
  const second = chooseInitialSpawnPosition([{ ...first, health: 100 }]);

  assert.deepEqual(first, INITIAL_SPAWN_POSITIONS[0]);
  assert.deepEqual(second, INITIAL_SPAWN_POSITIONS[1]);
  assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= 180);
});

test("initial spawns skip occupied preferred positions", () => {
  const first = INITIAL_SPAWN_POSITIONS[0];
  const second = chooseInitialSpawnPosition([{ ...first, health: 100 }]);

  assert.notDeepEqual(second, first);
  assert.ok(Math.hypot(first.x - second.x, first.y - second.y) >= 180);
});

test("respawns randomly without placing a tank in an obstacle or another living tank", () => {
  const players = [
    { x: 1200, y: 800, health: 100 },
    { x: 350, y: 300, health: 0 },
  ];
  const values = [0.5, 0.5, 0.3, 0.3];
  const spawn = chooseRespawnPosition(players, () => values.shift() ?? 0.3);

  assert.deepEqual(spawn, { x: 728, y: 486 });
});

test("uses a safe fallback search if random candidates keep landing in obstacles", () => {
  let useObstacleX = true;
  const spawn = chooseRespawnPosition([], () => {
    if (useObstacleX) {
      useObstacleX = false;
      return 0.4;
    }
    useObstacleX = true;
    return 0.4;
  });

  assert.deepEqual(spawn, { x: 20, y: 15 });
  assert.ok(spawn.x >= 20 && spawn.x <= 980);
  assert.ok(spawn.y >= 15 && spawn.y <= 585);
});

test("respawns reject occupied positions and keep clear of living tanks", () => {
  const values = [0.5, 0.5, 0.5085, 0.5095, 0.55, 0.5];
  const spawn = chooseRespawnPosition(
    [{ x: 1200, y: 800, health: 100 }],
    () => values.shift() ?? 0.55,
  );

  assert.deepEqual(spawn, { x: 1318, y: 800 });
  assert.ok(Math.hypot(spawn.x - 1200, spawn.y - 800) >= 100);
});
