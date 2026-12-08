import { Client, Room } from "colyseus";
import {
  PLAYER_COLORS,
  STANDARD_LOBBY_CAPACITY,
} from "../shared/config";
import {
  canStartMatch,
  isLobbyAdmin,
  validatePrivateLobbyCapacity,
} from "../shared/lobbies";
import {
  ROUND_DURATION_MS,
  ROUND_SUMMARY_DURATION_MS,
  remainingSeconds,
} from "../shared/round";
import { chooseRespawnPosition } from "./respawn";
import { GameState, PlayerState, ScoreState } from "./schema";
import { EMPTY_PLAYER_INPUT, fireCannon, sanitizeInput, stepSimulation, type PlayerInput } from "./simulation";

const SPAWNS = [
  [500, 300],
  [440, 300],
  [560, 300],
  [500, 240],
  [500, 360],
  [440, 240],
  [560, 360],
  [380, 300],
] as const;

const RESPAWN_DELAY_MS = 1500;

class MatchRoom extends Room<GameState> {
  maxClients = STANDARD_LOBBY_CAPACITY;
  private inputs = new Map<string, PlayerInput>();
  private respawnTimers = new Map<string, number>();
  private roundTimeRemainingMs = ROUND_DURATION_MS;
  private summaryTimeRemainingMs = 0;
  protected get isPrivateLobby() {
    return false;
  }

  onCreate(options: { maxPlayers?: unknown } = {}) {
    this.maxClients = this.isPrivateLobby
      ? validatePrivateLobbyCapacity(options.maxPlayers)
      : STANDARD_LOBBY_CAPACITY;
    const state = new GameState();
    state.maxPlayers = this.maxClients;
    state.isPrivate = this.isPrivateLobby;
    this.setState(state);
    this.setSimulationInterval((deltaTime) => {
      const state = this.state;
      if (state.phase === "playing") {
        this.updateRespawns(deltaTime);
        stepSimulation(state.players, state.bullets, this.inputs, deltaTime, Math.random, (victimId, killerId) => {
          const victim = state.scores.get(victimId);
          const killer = state.scores.get(killerId);
          if (victim) victim.deaths += 1;
          if (killer) killer.kills += 1;
          const player = state.players.get(victimId);
          if (player) {
            player.deathAnimationMs = RESPAWN_DELAY_MS;
            this.respawnTimers.set(victimId, RESPAWN_DELAY_MS);
          }
        });
        this.roundTimeRemainingMs = Math.max(0, this.roundTimeRemainingMs - deltaTime);
        state.roundTimeRemainingSeconds = remainingSeconds(this.roundTimeRemainingMs);
        if (this.roundTimeRemainingMs === 0) this.finishRound();
        return;
      }

      if (state.phase === "summary") {
        this.summaryTimeRemainingMs = Math.max(0, this.summaryTimeRemainingMs - deltaTime);
        state.summaryTimeRemainingSeconds = remainingSeconds(this.summaryTimeRemainingMs);
        if (this.summaryTimeRemainingMs === 0) this.startNextRound();
      }
    }, 1000 / 60);
    this.onMessage("input", (client, message: unknown) => {
      if (this.state.phase !== "playing") return;
      const input = sanitizeInput(message);
      if (input) this.inputs.set(client.sessionId, input);
    });
    this.onMessage("fire-cannon", (client) => {
      if (this.state.phase !== "playing") return;
      const player = this.state.players.get(client.sessionId);
      if (player) fireCannon(player, client.sessionId, this.state.bullets);
    });
    this.onMessage("start-match", (client) => {
      if (this.state.phase !== "lobby") return;
      if (!isLobbyAdmin(client.sessionId, this.state.adminSessionId)) {
        client.send("lobby-error", "Only the lobby host can start the match.");
        return;
      }
      if (!canStartMatch(this.state.players.size)) {
        client.send("lobby-error", "At least two players are required to start.");
        return;
      }
      this.lock();
      this.startMatch();
    });
  }

  onJoin(client: Client, options: { username?: unknown }) {
    if (this.state.phase !== "lobby" || this.state.players.size >= this.maxClients) {
      client.leave(4001, "This lobby is no longer accepting players.");
      return;
    }

    const username = typeof options?.username === "string"
      ? options.username.replace(/[\u0000-\u001f\u007f]/g, "").trim().replace(/\s+/g, " ").slice(0, 20)
      : "";
    if (!username) {
      client.leave(4000, "Enter a username to join.");
      return;
    }

    const spawn = SPAWNS[this.state.players.size % SPAWNS.length];
    const player = new PlayerState();
    player.username = username;
    player.x = spawn[0];
    player.y = spawn[1];
    player.color = PLAYER_COLORS[this.state.players.size % PLAYER_COLORS.length];
    player.machineGunAmmo = 100;
    player.machineGunFireCooldownMs = 0;
    this.state.players.set(client.sessionId, player);
    if (!this.state.adminSessionId) this.state.adminSessionId = client.sessionId;
    const score = new ScoreState();
    score.username = username;
    this.state.scores.set(client.sessionId, score);
    this.inputs.set(client.sessionId, { ...EMPTY_PLAYER_INPUT });
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.inputs.delete(client.sessionId);
    this.respawnTimers.delete(client.sessionId);
    if (this.state.phase === "lobby" && this.state.adminSessionId === client.sessionId) {
      this.state.adminSessionId = this.state.players.keys().next().value ?? "";
    }
  }

  onDispose() {
    this.inputs.clear();
    this.respawnTimers.clear();
  }

  private finishRound() {
    this.state.roundActive = false;
    this.state.phase = "summary";
    this.state.roundTimeRemainingSeconds = 0;
    this.summaryTimeRemainingMs = ROUND_SUMMARY_DURATION_MS;
    this.state.summaryTimeRemainingSeconds = remainingSeconds(this.summaryTimeRemainingMs);
    this.inputs.clear();
    this.respawnTimers.clear();
    this.state.bullets.clear();
  }

  private startNextRound() {
    const state = this.state;
    state.roundNumber += 1;
    state.roundActive = true;
    state.phase = "playing";
    state.roundTimeRemainingSeconds = remainingSeconds(ROUND_DURATION_MS);
    state.summaryTimeRemainingSeconds = 0;
    this.roundTimeRemainingMs = ROUND_DURATION_MS;
    this.summaryTimeRemainingMs = 0;
    state.scores.clear();
    state.bullets.clear();
    let playerIndex = 0;
    for (const [id, player] of state.players) {
      const spawn = SPAWNS[playerIndex % SPAWNS.length];
      player.x = spawn[0];
      player.y = spawn[1];
      player.angle = 0;
      player.turretAngle = 0;
      player.speed = 0;
      player.health = 100;
      player.deathAnimationMs = 0;
      player.machineGunAmmo = 100;
      player.machineGunReloadMs = 0;
      player.machineGunFireCooldownMs = 0;
      player.cannonCooldownMs = 0;
      const score = new ScoreState();
      score.username = player.username;
      state.scores.set(id, score);
      this.inputs.set(id, { ...EMPTY_PLAYER_INPUT });
      playerIndex += 1;
    }
  }

  private updateRespawns(deltaTime: number) {
    for (const [id, remainingMs] of this.respawnTimers) {
      const player = this.state.players.get(id);
      if (!player) {
        this.respawnTimers.delete(id);
        continue;
      }

      const nextRemainingMs = Math.max(0, remainingMs - deltaTime);
      player.deathAnimationMs = nextRemainingMs;
      if (nextRemainingMs > 0) {
        this.respawnTimers.set(id, nextRemainingMs);
        continue;
      }

      const spawn = chooseRespawnPosition(this.state.players.values());
      player.x = spawn.x;
      player.y = spawn.y;
      player.angle = 0;
      player.turretAngle = 0;
      player.speed = 0;
      player.health = 100;
      player.machineGunAmmo = 100;
      player.machineGunReloadMs = 0;
      player.machineGunFireCooldownMs = 0;
      player.cannonCooldownMs = 0;
      this.inputs.set(id, { ...EMPTY_PLAYER_INPUT });
      this.respawnTimers.delete(id);
    }
  }

  private startMatch() {
    this.state.phase = "playing";
    this.state.roundActive = true;
    this.state.roundNumber = 1;
    this.state.roundTimeRemainingSeconds = remainingSeconds(ROUND_DURATION_MS);
    this.roundTimeRemainingMs = ROUND_DURATION_MS;
  }
}

export class PublicRoom extends MatchRoom {}

export class PrivateRoom extends MatchRoom {
  protected override get isPrivateLobby() {
    return true;
  }
}
