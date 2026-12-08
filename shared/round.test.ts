import test from "node:test";
import assert from "node:assert/strict";
import { rankScores, remainingSeconds } from "./round";

test("round time rounds up and never goes below zero", () => {
  assert.equal(remainingSeconds(60_000), 60);
  assert.equal(remainingSeconds(59_001), 60);
  assert.equal(remainingSeconds(59_000), 59);
  assert.equal(remainingSeconds(0), 0);
  assert.equal(remainingSeconds(-1), 0);
});

test("round standings rank by kills, then fewer deaths, and preserve ties", () => {
  const standings = rankScores([
    ["high-deaths", { username: "A", kills: 4, deaths: 3 }],
    ["low-deaths", { username: "B", kills: 4, deaths: 1 }],
    ["tie", { username: "C", kills: 4, deaths: 1 }],
    ["more-deaths", { username: "D", kills: 3, deaths: 0 }],
  ]);

  assert.deepEqual(
    standings.map(({ id, rank }) => [id, rank]),
    [["low-deaths", 1], ["tie", 1], ["high-deaths", 3], ["more-deaths", 4]],
  );
});
