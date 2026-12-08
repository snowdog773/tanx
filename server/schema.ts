import { MapSchema, Schema, type } from "@colyseus/schema";

export class PlayerState extends Schema {
  @type("string") username = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") angle = 0;
  @type("number") turretAngle = 0;
  @type("number") speed = 0;
  @type("number") health = 100;
  @type("number") deathAnimationMs = 0;
  @type("string") color = "#39a852";
  @type("number") machineGunAmmo = 100;
  @type("number") machineGunReloadMs = 0;
  @type("number") cannonCooldownMs = 0;
}

export class BulletState extends Schema {
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") angle = 0;
  @type("number") speed = 0;
  @type("number") size = 0;
  @type("number") damage = 0;
  @type("string") weapon = "cannon";
  @type("string") ownerId = "";
  @type("number") ageMs = 0;
}

export class ScoreState extends Schema {
  @type("string") username = "";
  @type("number") kills = 0;
  @type("number") deaths = 0;
}

export class GameState extends Schema {
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
  @type({ map: BulletState }) bullets = new MapSchema<BulletState>();
  @type({ map: ScoreState }) scores = new MapSchema<ScoreState>();
  @type("string") phase = "lobby";
  @type("string") adminSessionId = "";
  @type("number") maxPlayers = 4;
  @type("boolean") isPrivate = false;
  @type("number") roundNumber = 0;
  @type("number") roundTimeRemainingSeconds = 60;
  @type("number") summaryTimeRemainingSeconds = 0;
  @type("boolean") roundActive = false;
}
