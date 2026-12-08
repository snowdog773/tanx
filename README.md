# Tanx

Tanx is a browser-based multiplayer tank game. Players enter a username to quick-join a public match or create/join a private lobby—there are no accounts or sign-up flow.

## Requirements

- Node.js 20.9 or newer
- npm

## Run locally

Install dependencies once:

```sh
npm install
```

Start the Colyseus game server in one terminal:

```sh
npm run server
```

Start the Next.js browser app in another terminal:

```sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), choose a username, then quick-join a four-player public lobby or create a private lobby for 2-10 players. Share the private lobby link for others to join. The first player is the host and can start once at least two players are present; other players wait in the lobby until then.

The game server listens on port `2567`. Set `GAME_SERVER_PORT` to change it, and set `NEXT_PUBLIC_GAME_SERVER_URL` (for example, `wss://games.example.com`) when the game server is hosted separately. The game server must be reachable by browsers over WebSocket; use `wss://` when serving the site over HTTPS. Private invite links are bearer links: anyone with the link can join while the lobby is open. Lobby hosts are currently identified by their live Colyseus session ID; a future authentication layer can replace this transport identity without making usernames an authorization mechanism.

## Controls

- **WASD** or **arrow keys** to move and turn
- **Mouse** to aim
- **Left click** to fire the cannon
- **Right click** to hold the machine gun

Movement, aiming, collision, ammunition, reloads, projectiles, and damage are simulated by the Colyseus server. The browser sends control input and renders interpolated server state.

Rounds last 60 seconds after the host starts. Tanks that reach zero health play a brief explosion and respawn at a random safe position with full health. At the end of each round, standings are shown in order of kills, with fewer deaths breaking ties; the next round starts after a 10-second summary.

## Validation

```sh
npm test
npm run typecheck
npm run build
```
