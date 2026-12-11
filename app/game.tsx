"use client";

import { useEffect, useRef, useState } from "react";
import { Client, Room } from "colyseus.js";
import type { GameState } from "../server/schema";
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  OBSTACLES,
  VIEWPORT_HEIGHT,
  VIEWPORT_WIDTH,
} from "../shared/config";
import { getCameraOffset, screenToWorld } from "../shared/camera";
import { canStartMatch } from "../shared/lobbies";
import { rankScores } from "../shared/round";

type PlayerFrame = {
  id: string;
  username: string;
  x: number;
  y: number;
  angle: number;
  turretAngle: number;
  health: number;
  deathAnimationMs: number;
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
type ScoreFrame = { id: string; username: string; kills: number; deaths: number };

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
      deathAnimationMs: player.deathAnimationMs,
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

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const corner = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + corner, y);
  ctx.arcTo(x + width, y, x + width, y + height, corner);
  ctx.arcTo(x + width, y + height, x, y + height, corner);
  ctx.arcTo(x, y + height, x, y, corner);
  ctx.arcTo(x, y, x + width, y, corner);
  ctx.closePath();
}

function rotatedHullPath(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corners = [[-19, -14], [19, -14], [19, 14], [-19, 14]] as const;
  ctx.beginPath();
  corners.forEach(([localX, localY], index) => {
    const worldX = x + localX * cos - localY * sin;
    const worldY = y + localX * sin + localY * cos;
    if (index === 0) ctx.moveTo(worldX, worldY);
    else ctx.lineTo(worldX, worldY);
  });
  ctx.closePath();
}

function drawDirectionalHullShading(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
) {
  ctx.save();
  rotatedHullPath(ctx, x, y, angle);
  ctx.clip();
  const light = ctx.createLinearGradient(x - 24, y - 22, x + 24, y + 22);
  light.addColorStop(0, "rgba(255,255,255,.42)");
  light.addColorStop(0.38, "rgba(255,255,255,.08)");
  light.addColorStop(1, "rgba(0,0,0,.4)");
  ctx.fillStyle = light;
  ctx.fillRect(x - 32, y - 32, 64, 64);
  const colorWash = ctx.createLinearGradient(x - 18, y - 18, x + 18, y + 18);
  colorWash.addColorStop(0, `${color}00`);
  colorWash.addColorStop(1, "rgba(8,14,9,.2)");
  ctx.fillStyle = colorWash;
  ctx.fillRect(x - 24, y - 24, 48, 48);
  ctx.restore();
}

function drawDirectionalTurretShading(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.clip();
  const light = ctx.createRadialGradient(x - 5, y - 6, 1, x, y, 13);
  light.addColorStop(0, "rgba(255,255,255,.58)");
  light.addColorStop(0.45, `${color}00`);
  light.addColorStop(1, "rgba(0,0,0,.42)");
  ctx.fillStyle = light;
  ctx.fillRect(x - 12, y - 12, 24, 24);
  ctx.restore();
}

function drawTank(ctx: CanvasRenderingContext2D, player: PlayerFrame, isLocal: boolean) {
  if (player.health <= 0) {
    const progress = Math.max(0, Math.min(1, 1 - player.deathAnimationMs / 1500));
    ctx.save();
    ctx.globalAlpha = 1 - progress;
    ctx.fillStyle = "#ffb347";
    ctx.beginPath();
    ctx.arc(player.x, player.y, 8 + progress * 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ff6048";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 12 + progress * 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const shadow = ctx.createRadialGradient(player.x + 7, player.y + 9, 2, player.x + 7, player.y + 9, 30);
  shadow.addColorStop(0, "rgba(8,13,9,.42)");
  shadow.addColorStop(1, "rgba(8,13,9,0)");
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 7, player.y + 9, 30, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.fillStyle = "#252e25";
  for (const trackY of [-17, 7]) {
    roundedRectPath(ctx, -24, trackY, 48, 10, 4);
    ctx.fill();
    ctx.strokeStyle = "#111710";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(207,218,191,.4)";
  ctx.lineWidth = 1;
  for (let treadX = -19; treadX <= 19; treadX += 6) {
    ctx.beginPath();
    ctx.moveTo(treadX, -16);
    ctx.lineTo(treadX, -9);
    ctx.moveTo(treadX, 8);
    ctx.lineTo(treadX, 15);
    ctx.stroke();
  }

  roundedRectPath(ctx, -19, -14, 38, 28, 6);
  ctx.fillStyle = player.color;
  ctx.fill();
  ctx.strokeStyle = "#172118";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  drawDirectionalHullShading(ctx, player.x, player.y, player.angle, player.color);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  roundedRectPath(ctx, -13, -9, 25, 16, 4);
  ctx.fillStyle = "rgba(19,31,21,.28)";
  ctx.fill();
  ctx.strokeStyle = "rgba(235,244,222,.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.16)";
  ctx.beginPath();
  ctx.moveTo(11, -12);
  ctx.lineTo(17, -8);
  ctx.lineTo(17, 7);
  ctx.lineTo(11, 11);
  ctx.fill();
  ctx.restore();

  const turretShadow = ctx.createRadialGradient(player.x + 4, player.y + 5, 1, player.x + 4, player.y + 5, 15);
  turretShadow.addColorStop(0, "rgba(6,11,7,.38)");
  turretShadow.addColorStop(1, "rgba(6,11,7,0)");
  ctx.fillStyle = turretShadow;
  ctx.beginPath();
  ctx.ellipse(player.x + 4, player.y + 5, 15, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.turretAngle);
  roundedRectPath(ctx, 1, -5, 35, 10, 3);
  ctx.fillStyle = "#151d18";
  ctx.fill();
  roundedRectPath(ctx, 3, -3, 30, 6, 2);
  ctx.fillStyle = "#59675a";
  ctx.fill();
  roundedRectPath(ctx, 29, -5, 7, 10, 2);
  ctx.fillStyle = "#1a231c";
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#142017";
  ctx.beginPath();
  ctx.arc(player.x, player.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.color;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 10, 0, Math.PI * 2);
  ctx.fill();
  drawDirectionalTurretShading(ctx, player.x, player.y, player.color);
  ctx.strokeStyle = "#172118";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 10, 0, Math.PI * 2);
  ctx.stroke();

  const label = `${player.username}${isLocal ? " (you)" : ""}`;
  ctx.font = "13px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(8,14,10,.88)";
  ctx.strokeText(label, player.x, player.y - 36);
  ctx.fillStyle = "#edf2e8";
  ctx.fillText(label, player.x, player.y - 36);
  ctx.fillStyle = "#152019";
  ctx.fillRect(player.x - 22, player.y - 29, 44, 6);
  ctx.fillStyle = player.health > 30 ? "#8de35e" : "#ff6055";
  ctx.fillRect(player.x - 21, player.y - 28, 42 * Math.max(0, player.health) / 100, 4);
}

function drawTarget(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const direction of [-1, 1]) {
    ctx.moveTo(direction * 5, 0);
    ctx.lineTo(direction * 13, 0);
    ctx.moveTo(0, direction * 5);
    ctx.lineTo(0, direction * 13);
  }
  ctx.strokeStyle = "rgba(7,12,9,.95)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#fff9db";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffdc57";
  ctx.fill();
  ctx.strokeStyle = "#101710";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawArena(ctx: CanvasRenderingContext2D, frame: Frame, localId: string, pointer: { x: number; y: number } | null) {
  const localPlayer = frame.players.find((player) => player.id === localId);
  const camera = localPlayer
    ? getCameraOffset(localPlayer.x, localPlayer.y)
    : { x: 0, y: 0 };
  ctx.fillStyle = "#77846b";
  ctx.fillRect(0, 0, VIEWPORT_WIDTH, VIEWPORT_HEIGHT);
  ctx.strokeStyle = "rgba(255,255,255,.07)";
  ctx.lineWidth = 1;
  for (let x = Math.floor(camera.x / 40) * 40 + 20; x < camera.x + VIEWPORT_WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x - camera.x, 0);
    ctx.lineTo(x - camera.x, VIEWPORT_HEIGHT);
    ctx.stroke();
  }
  for (let y = Math.floor(camera.y / 40) * 40 + 20; y < camera.y + VIEWPORT_HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y - camera.y);
    ctx.lineTo(VIEWPORT_WIDTH, y - camera.y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#c5eb62";
  ctx.lineWidth = 3;
  ctx.strokeRect(-camera.x, -camera.y, ARENA_WIDTH, ARENA_HEIGHT);
  for (const obstacle of OBSTACLES) {
    ctx.fillStyle = "#473d2d";
    ctx.fillRect(obstacle.x - camera.x, obstacle.y - camera.y, obstacle.width, obstacle.height);
    ctx.fillStyle = "#68563b";
    ctx.fillRect(obstacle.x - camera.x + 5, obstacle.y - camera.y + 5, obstacle.width - 10, obstacle.height - 10);
  }
  for (const bullet of frame.bullets) {
    ctx.save();
    ctx.translate(bullet.x - camera.x, bullet.y - camera.y);
    ctx.rotate(bullet.angle);
    ctx.fillStyle = bullet.weapon === "cannon" ? "#ff674d" : "#fff3c4";
    ctx.fillRect(-bullet.size / 2, -bullet.size / 4, bullet.size, bullet.size / 2);
    ctx.restore();
  }
  for (const player of frame.players) {
    drawTank(ctx, {
      ...player,
      x: player.x - camera.x,
      y: player.y - camera.y,
    }, player.id === localId);
  }
  if (pointer) drawTarget(ctx, pointer.x, pointer.y);
}

type GameMode = "quick" | "private" | "invite";

export function Game({
  username,
  mode,
  roomId,
  maxPlayers,
  onLeave,
}: {
  username: string;
  mode: GameMode;
  roomId?: string;
  maxPlayers?: number;
  onLeave: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<Room<GameState> | null>(null);
  const [status, setStatus] = useState("Connecting to the arena…");
  const [localId, setLocalId] = useState("");
  const [stats, setStats] = useState<PlayerFrame | null>(null);
  const [playerCount, setPlayerCount] = useState(0);
  const [scores, setScores] = useState<ScoreFrame[]>([]);
  const [roundNumber, setRoundNumber] = useState(0);
  const [roundTimeRemainingSeconds, setRoundTimeRemainingSeconds] = useState(60);
  const [summaryTimeRemainingSeconds, setSummaryTimeRemainingSeconds] = useState(0);
  const [phase, setPhase] = useState("lobby");
  const [adminSessionId, setAdminSessionId] = useState("");
  const [isPrivate, setIsPrivate] = useState(mode !== "quick");
  const [maxLobbyPlayers, setMaxLobbyPlayers] = useState(maxPlayers ?? 4);
  const [lobbyPlayers, setLobbyPlayers] = useState<Array<{ id: string; username: string }>>([]);
  const [shareLink, setShareLink] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [lobbyError, setLobbyError] = useState("");

  useEffect(() => {
    let active = true;
    let room: Room<GameState> | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const drawingContext = ctx;

    let frames: Frame[] = [];
    let mouseX = VIEWPORT_WIDTH / 2;
    let mouseY = VIEWPORT_HEIGHT / 2;
    let pointerInside = false;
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
      mouseX = ((event.clientX - bounds.left) / bounds.width) * VIEWPORT_WIDTH;
      mouseY = ((event.clientY - bounds.top) / bounds.height) * VIEWPORT_HEIGHT;
      pointerInside = true;
    };
    const pointerLeave = () => {
      pointerInside = false;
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
    canvas.addEventListener("mouseleave", pointerLeave);
    canvas.addEventListener("mousedown", mouseDown);
    window.addEventListener("mouseup", mouseUp);
    canvas.addEventListener("contextmenu", contextMenu);

    async function connect() {
      try {
        const client = new Client(getServerAddress());
        if (mode === "quick") {
          room = await client.joinOrCreate<GameState>("public", { username });
        } else if (mode === "private") {
          room = await client.create<GameState>("private", { username, maxPlayers });
        } else {
          if (!roomId) throw new Error("This private lobby link is missing its room ID.");
          room = await client.joinById<GameState>(roomId, { username });
        }
        if (!active) {
          await room.leave();
          return;
        }
        roomRef.current = room;
        setLocalId(room.sessionId);
        setStatus("Connected");
        if (mode === "private" || mode === "invite") {
          const invite = new URL(window.location.href);
          invite.searchParams.set("lobby", room.roomId);
          window.history.replaceState(null, "", invite);
          setShareLink(invite.toString());
        }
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
            deathAnimationMs: own.deathAnimationMs,
            color: own.color,
            machineGunAmmo: own.machineGunAmmo,
            machineGunReloadMs: own.machineGunReloadMs,
            cannonCooldownMs: own.cannonCooldownMs,
          } : null);
          setPlayerCount(state.players?.size ?? 0);
          setScores(Array.from(state.scores?.entries() ?? []).map(([id, score]) => ({
            id,
            username: score.username,
            kills: score.kills,
            deaths: score.deaths,
          })));
          setRoundNumber(state.roundNumber);
          setRoundTimeRemainingSeconds(state.roundTimeRemainingSeconds);
          setSummaryTimeRemainingSeconds(state.summaryTimeRemainingSeconds);
          setPhase(state.phase);
          setAdminSessionId(state.adminSessionId);
          setIsPrivate(state.isPrivate);
          setMaxLobbyPlayers(state.maxPlayers);
          setLobbyPlayers(Array.from(state.players?.entries() ?? []).map(([id, player]) => ({
            id,
            username: player.username,
          })));
        });
        room.onMessage("lobby-error", (message: string) => {
          if (active) setLobbyError(message);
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
          const camera = self ? getCameraOffset(self.x, self.y) : { x: 0, y: 0 };
          const pointer = screenToWorld(mouseX, mouseY, camera);
          const aimAngle = self ? Math.atan2(pointer.y - self.y, pointer.x - self.x) : 0;
          room.send("input", { ...keys, aimAngle, machineGun: firing });
        }, 50);
      } catch (error) {
        if (active) setStatus(error instanceof Error ? error.message : "Could not connect to the game server.");
      }
    }

    function render() {
      const frame: Frame = frames.length
        ? interpolateFrames(frames, performance.now() - INTERPOLATION_DELAY)
        : { time: performance.now(), players: [], bullets: [] };
      drawArena(drawingContext, frame, room?.sessionId ?? "", pointerInside ? { x: mouseX, y: mouseY } : null);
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
      canvas.removeEventListener("mouseleave", pointerLeave);
      canvas.removeEventListener("mousedown", mouseDown);
      window.removeEventListener("mouseup", mouseUp);
      canvas.removeEventListener("contextmenu", contextMenu);
      roomRef.current = null;
      if (room) void room.leave();
    };
  }, [username, mode, roomId, maxPlayers]);

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopyStatus("Link copied");
    } catch {
      setCopyStatus("Could not copy link");
    }
  }

  return (
    <main className="game-shell">
      <header className="game-header">
        <div>
          <p className="eyebrow">{isPrivate ? "PRIVATE LOBBY" : "QUICK MATCH"} · {playerCount}/{maxLobbyPlayers} PLAYERS</p>
          <h1>Tanx</h1>
        </div>
        <div className="header-actions">
          {phase !== "lobby" && <span className="round-timer">
            {phase === "summary"
              ? `ROUND ${roundNumber} · NEXT ${summaryTimeRemainingSeconds}s`
              : `ROUND ${roundNumber} · ${roundTimeRemainingSeconds}s`}
          </span>}
          <span className="connection-status">{status}</span>
          <button className="secondary-button" onClick={onLeave}>Leave match</button>
        </div>
      </header>
      <section className="arena-wrap" aria-label="Tank arena">
        <canvas
          ref={canvasRef}
          id="gameCanvas"
          width={VIEWPORT_WIDTH}
          height={VIEWPORT_HEIGHT}
          aria-label="Game arena. Move with WASD or arrow keys, aim with the mouse, left click to fire the cannon, right click for the machine gun."
        />
        {phase === "lobby" ? (
          <div className="lobby-panel" role="region" aria-labelledby="lobby-title">
            <p className="eyebrow">{isPrivate ? "PRIVATE MATCH" : "QUICK MATCH"}</p>
            <h2 id="lobby-title">Waiting in lobby</h2>
            <p className="lobby-description">
              {localId === adminSessionId
                ? "You are the host. Start when at least two players are ready."
                : "Waiting for the host to start the match."}
            </p>
            <ul className="lobby-roster">
              {lobbyPlayers.map((player) => (
                <li key={player.id}>
                  <span>{player.username}{player.id === localId ? " (you)" : ""}</span>
                  {player.id === adminSessionId && <strong>HOST</strong>}
                </li>
              ))}
              {Array.from({ length: Math.max(0, maxLobbyPlayers - lobbyPlayers.length) }, (_, index) => (
                <li className="open-slot" key={`open-${index}`}>Waiting for player...</li>
              ))}
            </ul>
            {isPrivate && shareLink && (
              <div className="share-link">
                <button className="secondary-button" onClick={() => void copyShareLink()}>Copy invite link</button>
                <span>{copyStatus || "Share this link to invite players."}</span>
              </div>
            )}
            {localId === adminSessionId && (
              <button
                className="lobby-start"
                disabled={!canStartMatch(lobbyPlayers.length)}
                onClick={() => roomRef.current?.send("start-match")}
              >
                Start match
              </button>
            )}
            {lobbyError && <p className="lobby-error" role="alert">{lobbyError}</p>}
          </div>
        ) : phase === "summary" ? (
          <div className="round-summary" role="dialog" aria-labelledby="round-summary-title">
            <p className="eyebrow">ROUND {roundNumber} COMPLETE</p>
            <h2 id="round-summary-title">Round standings</h2>
            <table>
              <thead>
                <tr><th>Rank</th><th>Player</th><th>Kills</th><th>Deaths</th></tr>
              </thead>
              <tbody>
                {rankScores(scores.map(({ id, ...score }) => [id, score])).map((score) => (
                  <tr key={score.id} className={score.id === localId ? "local-score" : undefined}>
                    <td>{score.rank}</td><td>{score.username}{score.id === localId ? " (you)" : ""}</td>
                    <td>{score.kills}</td><td>{score.deaths}</td>
                  </tr>
                ))}
                {scores.length === 0 && <tr><td colSpan={4}>No players recorded this round.</td></tr>}
              </tbody>
            </table>
            <p className="summary-countdown">Next round in {summaryTimeRemainingSeconds}s</p>
          </div>
        ) : phase === "playing" && stats?.health === 0 ? (
          <div className="eliminated-banner" role="status">Your tank was destroyed. Respawning...</div>
        ) : null}
      </section>
      <footer className="game-footer">
        <div className="player-readout">
          <strong>{username}</strong>
          {stats && <span>Health {stats.health}/100</span>}
          <span>Kills {scores.find((score) => score.id === localId)?.kills ?? 0}</span>
          <span>Deaths {scores.find((score) => score.id === localId)?.deaths ?? 0}</span>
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
