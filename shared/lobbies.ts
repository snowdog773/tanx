import {
  MAX_PRIVATE_LOBBY_CAPACITY,
  MIN_PRIVATE_LOBBY_CAPACITY,
} from "./config";

export function validatePrivateLobbyCapacity(value: unknown): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < MIN_PRIVATE_LOBBY_CAPACITY ||
    value > MAX_PRIVATE_LOBBY_CAPACITY
  ) {
    throw new Error(
      `Private lobby capacity must be between ${MIN_PRIVATE_LOBBY_CAPACITY} and ${MAX_PRIVATE_LOBBY_CAPACITY}.`,
    );
  }
  return value;
}

export function canStartMatch(playerCount: number) {
  return playerCount >= MIN_PRIVATE_LOBBY_CAPACITY;
}

export function isLobbyAdmin(requesterSessionId: string, adminSessionId: string) {
  return requesterSessionId !== "" && requesterSessionId === adminSessionId;
}
