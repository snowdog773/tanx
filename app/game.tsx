"use client";

import { useEffect, useRef, useState } from "react";
import { Client, Room } from "colyseus.js";
import type { GameState } from "../server/schema";
import { ARENA_HEIGHT, ARENA_WIDTH, OBSTACLES } from "../shared/config";

type PlayerFrame = {
  id: string;
  username: string;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  health: number;
  color: string;
  machineGunAmmo: number;
  machineGunReloadMs: number;
  cannonCooldownMs: number;
};

type BulletFrame = {
  id: string;
  x: number;
  y: number;
  angle: number;
  size: number;
  weapon: string;
};

type Frame = { time: number; players: PlayerFrame[]; bullets: BulletFrame[] };

const EMPTY_INPUT = { up: false, down: false, left: false, right: false };
const INTERPOLATION_DELAY = 100;

function getServerAddress() {
  const configured = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
  if (configured) return configured;
  if (typeof window === "undefined") return "ws://localhost:2567";
  return `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:2567`;
}

function readFrame(state: GameState): Frame {
  return {
    time: performance.now(),
    players: Array.from(state.players?.entries() ?? []).map(([id, player]) => ({
      id,
      username: player.username,
      x: player.x,
      y: player.y,
      angle: player.angle,
      turretAngle: player.turretAngle,
      health: player.health,
      color: player.color,
      machineGunAmmo: player.machineGunAmmo,
      machineGunReloadMs: player.machineGunReloadMs,
      cannonCooldownMs: player.cannonCooldownMs,
    })),
    bullets: Array.from(state.bullets?.entries() ?? []).map(([id, bullet]) => ({
      id,
      x: bullet.x,
      y: bullet.y,
      angle: bullet.angle,
      size: bullet.size,
      weapon: bullet.weapon,
    })),
  };
}

function interpolateFrames(frames: Frame[], time: number): Frame {
  if (frames.length < 2 || time <= frames[0].time) return frames[0];
  let before = frames[0];
  let after = frames[frames.length - 1];
  for (let index = 1; index < frames.length; index += 1) {
    if (frames[index].time >= time) {
      before = frames[index - 1];
      after = frames[index];
      break;
    }
  }
  const span = Math.max(1, after.time - before.time);
  const amount = Math.max(0, Math.min(1, (time - before.time) / span));
  const nextPlayers = new Map(after.players.map((player) => [player.id, player]));
  const players = before.players.map((player) => {
    const next = nextPlayers.get(player.id);
    if (!next) return player;
    return {
      ...next,
      x: player.x + (next.x - player.x) * amount,
      y: player.y + (next.y - player.y) * amount,
      angle: player.angle + Math.atan2(Math.sin(next.angle - player.angle), Math.cos(next.angle - player.angle)) * amount,
      turretAngle: player.turretAngle + Math.atan2(Math.sin(next.turretAngle - player.turretAngle), Math.cos(next.turretAngle - player.turretAngle)) * amount,
    };
  });
  const nextBullets = new Map(after.bullets.map((bullet) => [bullet.id, bullet]));
  const bullets = before.bullets.map((bullet) => {
    const next = nextBullets.get(bullet.id);
    return next
      ? { ...next, x: bullet.x + (next.x - bullet.x) * amount, y: bullet.y + (next.y - bullet.y) * amount }
      : bullet;
  });
  return { time, players, bullets };
}

function drawTank(
  ctx: CanvasRenderingContext2D,
  player: PlayerFrame,
  isLocal: boolean,
) {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  ctx.fillStyle = "#101820";
  ctx.fillRect(-26, -15, 5, 30);
  ctx.fillRect(21, -15, 5, 30);
  ctx.fillStyle = player.color;
  ctx.fillRect(-20, -12, 40, 24);
  ctx.fillStyle = "#d7e5d4";
  ctx.fillRect(-18, -3, 35, 5);
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#17221a";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.rotate(player.turretAngle - player.angle);
  ctx.strokeStyle = "#142018";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(32, 0);
  ctx.stroke();
  ctx.restore();

  const label = `${player.username}${isLocal ? " (you)" : ""}`;
  ctx.font = "13px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#102018";
  ctx.fillText(label, player.x, player.y - 36);
  ctx.fillStyle = "#152019";
  ctx.fillRect(player.x - 21, player.y - 29, 42, 5);
  ctx.fillStyle = player.health > 30 ? "#7ed957" : "#f05b50";
  ctx.fillRect(player.x - 21, player.y - 29, 42 * Math.max(0, player.health) / 100, 5);
}

function drawArena(ctx: CanvasRenderingContext2D, frame: Frame, localId: string) {
  ctx.fillStyle = "#77846b";
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
  ctx.strokeStyle = "rgba(255,255,255,.07)";
  ctx.lineWidth = 1;
  for (let x = 20; x < ARENA_WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA_HEIGHT);
    ctx.stroke();
  }
  for (let y = 20; y < ARENA_HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
    ctx.stroke();
  }
  for (const obstacle of OBSTACLES) {
    ctx.fillStyle = "#473d2d";
    ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
    ctx.fillStyle = "#68563b";
    ctx.fillRect(obstacle.x + 5, obstacle.y + 5, obstacle.width - 10, obstacle.height - 10);
  }
  for (const bullet of frame.bullets) {
    ctx.save();
    ctx.translate(bullet.x, bullet.y);
    ctx.rotate(bullet.angle);
    ctx.fillStyle = bullet.weapon === "cannon" ? "#ff674d" : "#fff3c4";
    ctx.fillRect(-bullet.size / 2, -bullet.size / 4, bullet.size, bullet.size / 2);
    ctx.restore();
  }
  for (const player of frame.players) drawTank(ctx, player, player.id === localId);
}

export function Game({ username, onLeave }: { username: string; onLeave: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<Room<GameState> | null>(null);
  const [status, setStatus] = useState("Connecting to the arena…");
  const [localId, setLocalId] = useState("");
  const [stats, setStats] = useState<PlayerFrame | null>(null);
  const [playerCount, setPlayerCount] = useState(0);

  useEffect(() => {
    let active = true;
    let room: Room<GameState> | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let frames: Frame[] = [];
    let mouseX = ARENA_WIDTH / 2;
    let mouseY = ARENA_HEIGHT / 2;
    let firing = false;
    let animationId = 0;
    let inputInterval: ReturnType<typeof setInterval> | undefined;
    const keys = { ...EMPTY_INPUT };

    const keyDown = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
      if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") keys.up = true;
      if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") keys.down = true;
      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = true;
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = true;
    };
    const keyUp = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp" || event.key.toLowerCase() === "w") keys.up = false;
      if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") keys.down = false;
      if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = false;
      if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = false;
    };
    const updatePointer = (event: MouseEvent) => {
      const bounds = canvas.getBoundingClientRect();
      mouseX = ((event.clientX - bounds.left) / bounds.width) * ARENA_WIDTH;
      mouseY = ((event.clientY - bounds.top) / bounds.height) * ARENA_HEIGHT;
    };
    const mouseDown = (event: MouseEvent) => {
      if (!room) return;
      updatePointer(event);
      if (event.button === 0) room.send("fire-cannon");
      if (event.button === 2) firing = true;
    };
    const mouseUp = (event: MouseEvent) => {
      if (event.button === 2) firing = false;
    };
    const contextMenu = (event: MouseEvent) => event.preventDefault();
    const blur = () => {
      keys.up = keys.down = keys.left = keys.right = false;
      firing = false;
    };

    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    window.addEventListener("blur", blur);
    canvas.addEventListener("mousemove", updatePointer);
    canvas.addEventListener("mousedown", mouseDown);
    window.addEventListener("mouseup", mouseUp);
    canvas.addEventListener("contextmenu", contextMenu);

    async function connect() {
      try {
        const client = new Client(getServerAddress());
        room = await client.joinOrCreate<GameState>("public", { username });
        if (!active) {
          await room.leave();
          return;
        }
        roomRef.current = room;
        setLocalId(room.sessionId);
        setStatus("In the match");
        room.onStateChange((state) => {
          if (!active) return;
          frames.push(readFrame(state));
          if (frames.length > 8) frames.shift();
          const own = state.players?.get(room!.sessionId);
          setStats(own ? {
            id: room!.sessionId,
            username: own.username,
            x: own.x,
            y: own.y,
            angle: own.angle,
            turretAngle: own.turretAngle,
            health: own.health,
            color: own.color,
            machineGunAmmo: own.machineGunAmmo,
            machineGunReloadMs: own.machineGunReloadMs,
            cannonCooldownMs: own.cannonCooldownMs,
          } : null);
          setPlayerCount(state.players?.size ?? 0);
        });
        room.onLeave(() => {
          if (active) setStatus("Disconnected from the match");
        });
        room.onError((_code, message) => {
          if (active) setStatus(message || "The game server reported an error.");
        });
        inputInterval = setInterval(() => {
          if (!room) return;
          const self = room.state.players?.get(room.sessionId);
          const aimAngle = self ? Math.atan2(mouseY - self.y, mouseX - self.x) : 0;
          room.send("input", { ...keys, aimAngle, machineGun: firing });
        }, 50);
      } catch (error) {
        if (active) setStatus(error instanceof Error ? error.message : "Could not connect to the game server.");
      }
    }

    function render() {
      if (frames.length) {
        const frame = interpolateFrames(frames, performance.now() - INTERPOLATION_DELAY);
        drawArena(ctx!, frame, room?.sessionId ?? "");
      } else {
        ctx!.fillStyle = "#77846b";
        ctx!.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }
      animationId = requestAnimationFrame(render);
    }

    void connect();
    render();
    return () => {
      active = false;
      cancelAnimationFrame(animationId);
      if (inputInterval) clearInterval(inputInterval);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      window.removeEventListener("blur", blur);
      canvas.removeEventListener("mousemove", updatePointer);
      canvas.removeEventListener("mousedown", mouseDown);
      window.removeEventListener("mouseup", mouseUp);
      canvas.removeEventListener("contextmenu", contextMenu);
      roomRef.current = null;
      if (room) void room.leave();
    };
  }, [username]);

  return (
    <main className="game-shell">
      <header className="game-header">
        <div>
          <p className="eyebrow">PUBLIC MATCH · {playerCount} PLAYER{playerCount === 1 ? "" : "S"}</p>
          <h1>Tanx</h1>
        </div>
        <div className="header-actions">
          <span className="connection-status">{status}</span>
          <button className="secondary-button" onClick={onLeave}>Leave match</button>
        </div>
      </header>
      <section className="arena-wrap" aria-label="Tank arena">
        <canvas
          ref={canvasRef}
          id="gameCanvas"
          width={ARENA_WIDTH}
          height={ARENA_HEIGHT}
          aria-label="Game arena. Move with WASD or arrow keys, aim with the mouse, left click to fire the cannon, right click for the machine gun."
        />
      </section>
      <footer className="game-footer">
        <div className="player-readout">
          <strong>{username}</strong>
          {stats && <span>Health {stats.health}/100</span>}
        </div>
        <div className="weapon-readout">
          <span>Cannon <strong>{stats && stats.cannonCooldownMs > 0 ? `${(stats.cannonCooldownMs / 1000).toFixed(1)}s` : "Ready"}</strong></span>
          <span>Machine gun <strong>{stats?.machineGunReloadMs ? `Reloading ${Math.ceil(stats.machineGunReloadMs / 100) / 10}s` : `${stats?.machineGunAmmo ?? 100} rounds`}</strong></span>
        </div>
        <p className="controls">WASD / arrows to drive · Mouse to aim · Left click: cannon · Right click: machine gun</p>
      </footer>
    </main>
  );
}
