import { BulletState, PlayerState } from "./schema";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  MACHINE_GUN_CAPACITY,
  OBSTACLES,
  TANK_HEIGHT,
  TANK_WIDTH,
} from "../shared/config";

export type PlayerInput = {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  aimAngle: number;
  machineGun: boolean;
};

type EntityMap<T> = {
  [Symbol.iterator](): Iterator<[string, T]>;
  set(key: string, value: T): unknown;
  delete(key: string): unknown;
};

export const EMPTY_PLAYER_INPUT: PlayerInput = {
  up: false,
  down: false,
  left: false,
  right: false,
  aimAngle: 0,
  machineGun: false,
};

const NOMINAL_FRAME_MS = 1000 / 60;

export function sanitizeInput(value: unknown): PlayerInput | null {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  if (typeof input.aimAngle !== "number" || !Number.isFinite(input.aimAngle)) return null;
  return {
    up: input.up === true,
    down: input.down === true,
    left: input.left === true,
    right: input.right === true,
    aimAngle: Math.atan2(Math.sin(input.aimAngle), Math.cos(input.aimAngle)),
    machineGun: input.machineGun === true,
  };
}

function collidesWithObstacle(x: number, y: number) {
  const tank = { x: x - TANK_WIDTH / 2, y: y - TANK_HEIGHT / 2, width: TANK_WIDTH, height: TANK_HEIGHT };
  return OBSTACLES.some((obstacle) =>
    tank.x < obstacle.x + obstacle.width &&
    tank.x + tank.width > obstacle.x &&
    tank.y < obstacle.y + obstacle.height &&
    tank.y + tank.height > obstacle.y
  );
}

function wrapAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function createBullet(
  ownerId: string,
  player: PlayerState,
  weapon: "cannon" | "machine-gun",
  random: () => number,
) {
  const bullet = new BulletState();
  const spread = weapon === "machine-gun" ? (random() - 0.5) * Math.PI * 0.02 : 0;
  bullet.x = player.x;
  bullet.y = player.y;
  bullet.angle = player.turretAngle + spread;
  bullet.speed = weapon === "cannon" ? 10 : 20;
  bullet.size = weapon === "cannon" ? 12 : 2;
  bullet.damage = weapon === "cannon" ? 35 : 5;
  bullet.weapon = weapon;
  bullet.ownerId = ownerId;
  return bullet;
}

export function fireCannon(
  player: PlayerState,
  ownerId: string,
  bullets: EntityMap<BulletState>,
  random: () => number = Math.random,
) {
  if (player.health <= 0 || player.cannonCooldownMs > 0) return false;
  player.cannonCooldownMs = 1000;
  bullets.set(crypto.randomUUID(), createBullet(ownerId, player, "cannon", random));
  return true;
}

export function stepSimulation(
  players: EntityMap<PlayerState>,
  bullets: EntityMap<BulletState>,
  inputs: Map<string, PlayerInput>,
  elapsedMs: number,
  random: () => number = Math.random,
  onPlayerKilled?: (victimId: string, killerId: string) => void,
) {
  const dt = Math.max(0, Math.min(50, elapsedMs));
  if (dt === 0) return;

  const stepCount = Math.ceil(dt / NOMINAL_FRAME_MS);
  const stepMs = dt / stepCount;
  const frameScale = stepMs / NOMINAL_FRAME_MS;

  for (let step = 0; step < stepCount; step += 1) {
    for (const [id, player] of players) {
      if (player.health <= 0) continue;
      const input = inputs.get(id) ?? EMPTY_PLAYER_INPUT;

      if (input.up && player.speed < 5) player.speed = Math.min(5, player.speed + 0.1 * frameScale);
      else if (input.down && player.speed > -5) player.speed = Math.max(-5, player.speed - 0.1 * frameScale);
      else if (player.speed > 0) player.speed = Math.max(0, player.speed - 0.2 * frameScale);
      else if (player.speed < 0) player.speed = Math.min(0, player.speed + 0.2 * frameScale);

      let nextX = player.x + Math.cos(player.angle) * player.speed * frameScale;
      let nextY = player.y + Math.sin(player.angle) * player.speed * frameScale;
      nextX = Math.max(TANK_WIDTH / 2, Math.min(ARENA_WIDTH - TANK_WIDTH / 2, nextX));
      nextY = Math.max(TANK_HEIGHT / 2, Math.min(ARENA_HEIGHT - TANK_HEIGHT / 2, nextY));
      if (!collidesWithObstacle(nextX, nextY)) {
        player.x = nextX;
        player.y = nextY;
      }

      if (input.left) player.angle -= 0.05 * frameScale;
      if (input.right) player.angle += 0.05 * frameScale;
      const difference = wrapAngle(input.aimAngle - player.turretAngle);
      const turretTurn = 0.05 * frameScale;
      if (Math.abs(difference) > turretTurn) player.turretAngle += Math.sign(difference) * turretTurn;
      else player.turretAngle = input.aimAngle;

      player.cannonCooldownMs = Math.max(0, player.cannonCooldownMs - stepMs);
      if (player.machineGunReloadMs > 0) {
        player.machineGunReloadMs = Math.max(0, player.machineGunReloadMs - stepMs);
        if (player.machineGunReloadMs === 0) player.machineGunAmmo = MACHINE_GUN_CAPACITY;
      }

      if (input.machineGun && player.machineGunReloadMs === 0) {
        player.machineGunFireCooldownMs = Math.max(0, player.machineGunFireCooldownMs - stepMs);
        if (player.machineGunFireCooldownMs === 0 && player.machineGunAmmo > 0) {
          bullets.set(crypto.randomUUID(), createBullet(id, player, "machine-gun", random));
          player.machineGunAmmo -= 1;
          player.machineGunFireCooldownMs = 50;
          if (player.machineGunAmmo === 0) player.machineGunReloadMs = 1000;
        }
      }
    }

    resolveTankCollisions(players);

    for (const [id, bullet] of bullets) {
      bullet.x += Math.cos(bullet.angle) * bullet.speed * frameScale;
      bullet.y += Math.sin(bullet.angle) * bullet.speed * frameScale;
      bullet.ageMs += stepMs;
      const hitObstacle = OBSTACLES.some((obstacle) =>
        bullet.x >= obstacle.x && bullet.x <= obstacle.x + obstacle.width &&
        bullet.y >= obstacle.y && bullet.y <= obstacle.y + obstacle.height
      );
      let hitTank = false;
      if (!hitObstacle) {
        for (const [playerId, player] of players) {
          if (playerId === bullet.ownerId || player.health <= 0) continue;
          if (
            bullet.x >= player.x - TANK_WIDTH / 2 &&
            bullet.x <= player.x + TANK_WIDTH / 2 &&
            bullet.y >= player.y - TANK_HEIGHT / 2 &&
            bullet.y <= player.y + TANK_HEIGHT / 2
          ) {
            const wasAlive = player.health > 0;
            player.health = Math.max(0, player.health - bullet.damage);
            if (player.health === 0) {
              player.speed = 0;
              if (wasAlive) onPlayerKilled?.(playerId, bullet.ownerId);
            }
            hitTank = true;
            break;
          }
        }
      }
      if (
        hitObstacle || hitTank || bullet.ageMs > 5000 ||
        bullet.x < 0 || bullet.x > ARENA_WIDTH || bullet.y < 0 || bullet.y > ARENA_HEIGHT
      ) bullets.delete(id);
    }
  }
}

function resolveTankCollisions(players: Iterable<[string, PlayerState]>) {
  const active = [...players].map(([, player]) => player).filter((player) => player.health > 0);
  for (let first = 0; first < active.length; first += 1) {
    for (let second = first + 1; second < active.length; second += 1) {
      const a = active[first];
      const b = active[second];
      const overlaps =
        Math.abs(a.x - b.x) < TANK_WIDTH &&
        Math.abs(a.y - b.y) < TANK_HEIGHT;
      if (overlaps) {
        const aX = a.x - Math.cos(a.angle) * a.speed;
        const aY = a.y - Math.sin(a.angle) * a.speed;
        const bX = b.x - Math.cos(b.angle) * b.speed;
        const bY = b.y - Math.sin(b.angle) * b.speed;
        if (!collidesWithObstacle(aX, aY)) {
          a.x = aX;
          a.y = aY;
        }
        if (!collidesWithObstacle(bX, bY)) {
          b.x = bX;
          b.y = bY;
        }
        a.speed = 0;
        b.speed = 0;
      }
    }
  }
}

declare module "./schema" {
  interface PlayerState {
    machineGunFireCooldownMs: number;
  }
}
