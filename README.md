# Tanx

Tanx is a browser-based multiplayer tank game. Players enter a username and join a public match—there are no accounts or sign-up flow.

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

Open [http://localhost:3000](http://localhost:3000), choose a username, and join. The game server listens on port `2567`. Set `GAME_SERVER_PORT` to change it, and set `NEXT_PUBLIC_GAME_SERVER_URL` (for example, `wss://games.example.com`) when the game server is hosted separately. The game server must be reachable by browsers over WebSocket; use `wss://` when serving the site over HTTPS.

## Controls

- **WASD** or **arrow keys** to move and turn
- **Mouse** to aim
- **Left click** to fire the cannon
- **Right click** to hold the machine gun

Movement, aiming, collision, ammunition, reloads, projectiles, and damage are simulated by the Colyseus server. The browser sends control input and renders interpolated server state.

## Validation

```sh
npm test
npm run typecheck
npm run build
```
