import { Client, Room } from "colyseus";
import { ArraySchema } from "@colyseus/schema";
import { MAX_PLAYERS, PLAYER_COLORS } from "../shared/config";
import { GameState, PlayerState } from "./schema";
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

export class PublicRoom extends Room<GameState> {
  maxClients = MAX_PLAYERS;
  private inputs = new Map<string, PlayerInput>();

  onCreate() {
    this.setState(new GameState());
    this.setSimulationInterval((deltaTime) => {
      const state = this.state;
      stepSimulation(state.players, state.bullets, this.inputs, deltaTime);
    }, 1000 / 60);
    this.onMessage("input", (client, message: unknown) => {
      const input = sanitizeInput(message);
      if (input) this.inputs.set(client.sessionId, input);
    });
    this.onMessage("fire-cannon", (client) => {
      const player = this.state.players.get(client.sessionId);
      if (player) fireCannon(player, client.sessionId, this.state.bullets);
    });
  }

  onJoin(client: Client, options: { username?: unknown }) {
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
    this.inputs.set(client.sessionId, { ...EMPTY_PLAYER_INPUT });
  }

  onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.inputs.delete(client.sessionId);
  }

  onDispose() {
    this.inputs.clear();
  }
}
