import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { createServer } from "node:http";
import { PublicRoom } from "./public-room";

const port = Number(process.env.GAME_SERVER_PORT ?? 2567);
const server = new Server({
  transport: new WebSocketTransport({ server: createServer() }),
});

server.define("public", PublicRoom);
server.listen(port).then(() => {
  console.log(`Tanx game server listening on ws://localhost:${port}`);
}).catch((error: unknown) => {
  console.error("Could not start the Tanx game server:", error);
  process.exitCode = 1;
});
