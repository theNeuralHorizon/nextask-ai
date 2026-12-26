import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDue } from "./due.ts";

const friday = new Date(2026, 11, 25, 10, 30);
const lateFriday = new Date(2026, 11, 25, 20, 15);

for (const [text, now, expected] of [
  ["Send roadmap to Marco tomorrow EOD urgent", friday, new Date(2026, 11, 26, 18, 0)],
  ["Call the bank tomorrow", friday, new Date(2026, 11, 26, 9, 0)],
  ["Ship it eod", friday, new Date(2026, 11, 25, 18, 0)],
  ["Ship it tonight", lateFriday, new Date(2026, 11, 25, 23, 59)],
  ["Plan the offsite next week", friday, new Date(2026, 11, 28, 9, 0)],
  ["Plan the offsite next week", new Date(2026, 11, 28, 9, 0), new Date(2027, 0, 4, 9, 0)],
  ["Plan the offsite next week", new Date(2026, 11, 27, 9, 0), new Date(2026, 11, 28, 9, 0)],
  ["Read the geodesic paper", friday, null],
] as const) {
  test(`${text} (${now.toDateString()})`, () => {
    assert.deepEqual(parseDue(text, now), expected);
  });
}
