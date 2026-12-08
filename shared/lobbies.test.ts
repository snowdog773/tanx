import test from "node:test";
import assert from "node:assert/strict";
import { canStartMatch, isLobbyAdmin, validatePrivateLobbyCapacity } from "./lobbies";

test("private lobby capacity is limited to 2 through 10 players", () => {
  assert.equal(validatePrivateLobbyCapacity(2), 2);
  assert.equal(validatePrivateLobbyCapacity(10), 10);
  for (const value of [1, 11, 2.5, "4", null]) {
    assert.throws(() => validatePrivateLobbyCapacity(value));
  }
});

test("a host can start a match with two or more players", () => {
  assert.equal(canStartMatch(1), false);
  assert.equal(canStartMatch(2), true);
  assert.equal(canStartMatch(3), true);
});

test("lobby host identity is based on the room session, not the chosen username", () => {
  assert.equal(isLobbyAdmin("session-1", "session-1"), true);
  assert.equal(isLobbyAdmin("session-2", "session-1"), false);
  assert.equal(isLobbyAdmin("", ""), false);
});
