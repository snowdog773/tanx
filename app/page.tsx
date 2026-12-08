"use client";

import { FormEvent, useState } from "react";
import { Game } from "./game";

export default function Home() {
  const [username, setUsername] = useState("");
  const [joinedAs, setJoinedAs] = useState("");

  function joinGame(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = username.trim().replace(/\s+/g, " ").slice(0, 20);
    if (name) setJoinedAs(name);
  }

  if (joinedAs) {
    return <Game username={joinedAs} onLeave={() => setJoinedAs("")} />;
  }

  return (
    <main className="landing">
      <section className="join-card" aria-labelledby="game-title">
        <p className="eyebrow">PUBLIC MATCH</p>
        <h1 id="game-title">Tanx</h1>
        <p className="intro">
          Roll in, take aim, and see who controls the arena.
        </p>
        <form onSubmit={joinGame}>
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
          <button type="submit" disabled={!username.trim()}>
            Join the game
          </button>
        </form>
        <p className="join-note">No account needed. Just pick a name and play.</p>
      </section>
    </main>
  );
}
