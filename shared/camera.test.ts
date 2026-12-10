import test from "node:test";
import assert from "node:assert/strict";
import { getCameraOffset, screenToWorld } from "./camera";

test("camera follows the player and clamps to the world edges", () => {
  assert.deepEqual(getCameraOffset(500, 300), { x: 0, y: 0 });
  assert.deepEqual(getCameraOffset(1200, 800), { x: 700, y: 500 });
  assert.deepEqual(getCameraOffset(2400, 1600), { x: 1400, y: 1000 });
});

test("screen aim coordinates convert into world coordinates with the camera offset", () => {
  assert.deepEqual(screenToWorld(500, 300, { x: 700, y: 500 }), { x: 1200, y: 800 });
});
