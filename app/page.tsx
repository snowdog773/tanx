"use client";

import { useEffect, useState } from "react";
import { Game } from "./game";
import {
  MAX_PRIVATE_LOBBY_CAPACITY,
  MIN_PRIVATE_LOBBY_CAPACITY,
  STANDARD_LOBBY_CAPACITY,
} from "../shared/config";

export default function Home() {
  const [username, setUsername] = useState("");
  const [privateCapacity, setPrivateCapacity] = useState(STANDARD_LOBBY_CAPACITY);
  const [gameRequest, setGameRequest] = useState<{
    username: string;
    mode: "quick" | "private" | "invite";
    roomId?: string;
    maxPlayers?: number;
  } | null>(null);
  const [inviteRoomId, setInviteRoomId] = useState("");

  useEffect(() => {
    setInviteRoomId(new URLSearchParams(window.location.search).get("lobby") ?? "");
  }, []);

  function startGame(mode: "quick" | "private" | "invite") {
    const name = username.trim().replace(/\s+/g, " ").slice(0, 20);
    if (!name) return;
    setGameRequest({
      username: name,
      mode,
      ...(mode === "invite" ? { roomId: inviteRoomId } : {}),
      ...(mode === "private" ? { maxPlayers: privateCapacity } : {}),
    });
  }

  if (gameRequest) {
    return <Game {...gameRequest} onLeave={() => setGameRequest(null)} />;
  }

  return (
    <main className="landing">
      <section className="join-card" aria-labelledby="game-title">
        <p className="eyebrow">{inviteRoomId ? "PRIVATE LOBBY INVITE" : "MULTIPLAYER TANK ARENA"}</p>
        <h1 id="game-title">Tanx</h1>
        <p className="intro">
          Roll in, take aim, and see who controls the arena.
        </p>
        <div className="join-form">
          <label htmlFor="username">Choose a username</label>
          <input
            id="username"
            name="username"
            autoComplete="nickname"
            maxLength={20}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="e.g. RumbleTank"
            required
            autoFocus
          />
          {inviteRoomId ? (
            <button type="button" disabled={!username.trim()} onClick={() => startGame("invite")}>
              Join private lobby
            </button>
          ) : (
            <>
              <button type="button" disabled={!username.trim()} onClick={() => startGame("quick")}>
                Quick join · {STANDARD_LOBBY_CAPACITY} players
              </button>
              <div className="private-create">
                <label htmlFor="private-capacity">Private lobby size</label>
                <input
                  id="private-capacity"
                  type="number"
                  min={MIN_PRIVATE_LOBBY_CAPACITY}
                  max={MAX_PRIVATE_LOBBY_CAPACITY}
                  value={privateCapacity}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isInteger(value)) setPrivateCapacity(value);
                  }}
                />
                <button
                  type="button"
                  disabled={!username.trim() || privateCapacity < MIN_PRIVATE_LOBBY_CAPACITY || privateCapacity > MAX_PRIVATE_LOBBY_CAPACITY}
                  onClick={() => startGame("private")}
                >
                  Create private lobby
                </button>
              </div>
            </>
          )}
        </div>
        <p className="join-note">
          No account needed. {inviteRoomId ? "This invite uses a private room link." : "Quick matches are open to join; private lobbies are shared by link."}
        </p>
      </section>
    </main>
  );
}
