import test from "node:test";
import assert from "node:assert/strict";
import { afterIdle, nextPoke, quietTime } from "../src/components/pet/behavior";

test("Apple prefers sleep at night and codes during a quiet spell", () => {
  for (const hour of [23, 0, 5]) assert.equal(afterIdle(hour, 0, 0.4), "sleeping");
  for (const hour of [6, 12, 22]) assert.equal(afterIdle(hour, 0, 0.4), "walking");
  assert.equal(afterIdle(12, 0, 0.2), "music");
  assert.equal(afterIdle(12, quietTime, 0.9), "coding");
  assert.equal(afterIdle(12, -Infinity, 0.9), "walking");
});

test("a third quick poke triggers protest, a pause resets it", () => {
  assert.deepEqual([0, 1, 2, 3].map(n => nextPoke(n, 700)), [1, 2, 3, 3]);
  assert.equal(nextPoke(2, 701), 1);
});
