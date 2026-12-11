import test from "node:test";
import assert from "node:assert/strict";
import { PlayerState, BulletState } from "./schema";
import { EMPTY_PLAYER_INPUT, fireCannon, sanitizeInput, stepSimulation } from "./simulation";

function player(x = 500, y = 300) {
  const state = new PlayerState();
  state.x = x;
  state.y = y;
  state.machineGunFireCooldownMs = 0;
  return state;
}

test("input accepts controls and aim only, never client-supplied state", () => {
  const input = sanitizeInput({ up: true, aimAngle: 4 * Math.PI, x: 900, health: 1 });
  assert.ok(input);
  assert.equal(input.up, true);
  assert.equal(input.down, false);
  assert.ok(Math.abs(input.aimAngle) < 1e-10);
  assert.equal("x" in input, false);
  assert.equal("health" in input, false);
  assert.equal(sanitizeInput({ up: true, aimAngle: Number.NaN }), null);
});

test("movement uses the established acceleration and stops at arena obstacles", () => {
  const tank = player(500, 200);
  const players = new Map([["p1", tank]]);
  const inputs = new Map([["p1", { ...EMPTY_PLAYER_INPUT, up: true }]]);
  for (let i = 0; i < 10; i += 1) stepSimulation(players, new Map(), inputs, 1000 / 60);
  assert.ok(tank.speed > 0.9 && tank.speed <= 1);
  assert.ok(tank.x > 500);

  tank.x = 100;
  tank.y = 300;
  tank.angle = Math.PI;
  tank.speed = 5;
  stepSimulation(players, new Map(), new Map(), 1000 / 60);
  assert.equal(tank.x, 100);
});

test("movement and projectiles stay consistent across different update intervals", () => {
  function simulate(updateMs: number, updateCount: number) {
    const tank = player(500, 200);
    const players = new Map([["p1", tank]]);
    const inputs = new Map([["p1", {
      ...EMPTY_PLAYER_INPUT,
      up: true,
      right: true,
      aimAngle: Math.PI / 2,
    }]]);
    const bullet = new BulletState();
    bullet.x = 200;
    bullet.y = 1000;
    bullet.speed = 10;
    bullet.ownerId = "p2";
    const bullets = new Map([["b1", bullet]]);

    for (let i = 0; i < updateCount; i += 1) {
      stepSimulation(players, bullets, inputs, updateMs);
    }

    return { tank, bullet };
  }

  const sixtyHz = simulate(1000 / 60, 60);
  const thirtyHz = simulate(1000 / 30, 30);
  const closeTo = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8);

  closeTo(thirtyHz.tank.x, sixtyHz.tank.x);
  closeTo(thirtyHz.tank.y, sixtyHz.tank.y);
  closeTo(thirtyHz.tank.speed, sixtyHz.tank.speed);
  closeTo(thirtyHz.tank.angle, sixtyHz.tank.angle);
  closeTo(thirtyHz.tank.turretAngle, sixtyHz.tank.turretAngle);
  closeTo(thirtyHz.bullet.x, sixtyHz.bullet.x);
  closeTo(thirtyHz.bullet.ageMs, sixtyHz.bullet.ageMs);
});

test("movement is blocked by obstacles across the expanded arena", () => {
  const tank = player(879, 620);
  tank.angle = 0;
  tank.speed = 5;
  const players = new Map([["p1", tank]]);

  stepSimulation(players, new Map(), new Map(), 1000 / 60);

  assert.equal(tank.x, 879);
  assert.ok(tank.x < 900);
});

test("cannon cooldown is server-owned and bullets damage other players", () => {
  const shooter = player(400, 300);
  const target = player(450, 300);
  shooter.turretAngle = 0;
  const players = new Map([["shooter", shooter], ["target", target]]);
  const bullets = new Map<string, BulletState>();
  assert.equal(fireCannon(shooter, "shooter", bullets, () => 0.5), true);
  assert.equal(fireCannon(shooter, "shooter", bullets, () => 0.5), false);
  for (let i = 0; i < 5; i += 1) stepSimulation(players, bullets, new Map(), 1000 / 60);
  assert.equal(target.health, 65);
  assert.equal(bullets.size, 0);
});

test("a player is eliminated once at zero health and the killer is reported", () => {
  const shooter = player(400, 300);
  const target = player(450, 300);
  target.speed = 2;
  const players = new Map([["shooter", shooter], ["target", target]]);
  const bullets = new Map<string, BulletState>();
  const bullet = new BulletState();
  bullet.x = 445;
  bullet.y = 300;
  bullet.speed = 1;
  bullet.damage = 100;
  bullet.ownerId = "shooter";
  bullets.set("lethal-shot", bullet);
  const eliminations: Array<[string, string]> = [];

  stepSimulation(players, bullets, new Map(), 1000 / 60, () => 0.5, (victim, killer) => {
    eliminations.push([victim, killer]);
  });

  assert.equal(target.health, 0);
  assert.equal(target.speed, 0);
  assert.deepEqual(eliminations, [["target", "shooter"]]);
});

test("machine gun has a finite magazine and server-side reload", () => {
  const tank = player();
  tank.turretAngle = 0;
  const players = new Map([["p1", tank]]);
  const bullets = new Map<string, BulletState>();
  const inputs = new Map([["p1", { ...EMPTY_PLAYER_INPUT, machineGun: true }]]);
  for (let i = 0; i < 100; i += 1) stepSimulation(players, bullets, inputs, 50, () => 0.5);
  assert.equal(tank.machineGunAmmo, 0);
  assert.ok(tank.machineGunReloadMs > 0);
  for (let i = 0; i < 20; i += 1) stepSimulation(players, bullets, new Map(), 50);
  assert.equal(tank.machineGunAmmo, 100);
  assert.equal(tank.machineGunReloadMs, 0);
});
