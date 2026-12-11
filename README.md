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

## VPS deployment

The Docker setup runs the Next.js site (`tanx-web:3000`) and Colyseus server (`tanx-game:2567`) as separate containers on the existing external Docker network `proxy-nw`. Neither app port is published on the VPS; Nginx Proxy Manager reaches them through that network.

The VPS needs Docker Engine with the Docker Compose v2 plugin, and the existing `proxy-nw` network must be shared with Nginx Proxy Manager.

In DNS, point `tanx.pitans.co.uk` and `games.tanx.pitans.co.uk` at the VPS. In Nginx Proxy Manager, create these proxy hosts and issue SSL certificates:

| Domain | Forward hostname | Forward port | WebSockets |
| --- | --- | ---: | --- |
| `tanx.pitans.co.uk` | `tanx-web` | `3000` | Off |
| `games.tanx.pitans.co.uk` | `tanx-game` | `2567` | On |

Enable Force SSL for both hosts. The game server uses the WebSocket host; the frontend's production URL is baked into the image at build time as `NEXT_PUBLIC_GAME_SERVER_URL` (default: `wss://games.tanx.pitans.co.uk`).

Add these GitHub Actions repository secrets for deployment: `HOST` (VPS address), `USERNAME` (SSH account), and `SSH_KEY` (private key used by GitHub Actions to access that account). The VPS account also needs Docker Compose access, membership in the existing `proxy-nw` network, and a GitHub read-only deploy key available to `git` for this repository. On each push to `main`, the workflow fetches the latest commit, rebuilds both images on the VPS, force-recreates both containers, waits for their health checks, and prunes dangling images. You can also start the workflow manually from the Actions tab.

For a local container test, ensure the Docker network exists, then run:

```sh
docker network inspect proxy-nw >/dev/null 2>&1 || docker network create proxy-nw
docker compose up -d --build
docker compose ps
```

Changing the WebSocket domain requires rebuilding the web image with `NEXT_PUBLIC_GAME_SERVER_URL` set to its new `wss://` URL. Lobby and round state is in-memory, so a deployment stops any active games and creates fresh lobbies.

## Controls

- **WASD** or **arrow keys** to move and turn
- **Mouse** to aim
- **Left click** to fire the cannon
- **Right click** to hold the machine gun

Movement, aiming, collision, ammunition, reloads, projectiles, and damage are simulated by the Colyseus server. The browser interpolates server state and draws the arena on a 2D canvas with fixed-direction lighting and shadows; gameplay remains server-authoritative.

The arena is 2400×1600 world units, viewed through a scrolling 1000×600 viewport that follows your tank. It includes obstacles throughout the map. Rounds last 60 seconds after the host starts. Tanks that reach zero health play a brief explosion and respawn at a random safe position with full health. At the end of each round, standings are shown in order of kills, with fewer deaths breaking ties; the next round starts after a 10-second summary.

## Validation

```sh
npm test
npm run typecheck
npm run build
```
