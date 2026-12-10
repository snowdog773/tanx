import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
} from "./config";

export type CameraOffset = {
  x: number;
  y: number;
};

export function getCameraOffset(playerX: number, playerY: number): CameraOffset {
  return {
    x: Math.max(0, Math.min(ARENA_WIDTH - VIEWPORT_WIDTH, playerX - VIEWPORT_WIDTH / 2)),
    y: Math.max(0, Math.min(ARENA_HEIGHT - VIEWPORT_HEIGHT, playerY - VIEWPORT_HEIGHT / 2)),
  };
}

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: CameraOffset,
) {
  return {
    x: screenX + camera.x,
    y: screenY + camera.y,
  };
}
