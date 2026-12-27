/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { MATCHES } from "./matches";

// Catches slips in hand-entered data. It can't tell whether a player really
// started, so line-ups still need checking against a published source.
test("slugs are unique", () => {
  const slugs = MATCHES.map((m) => m.slug);
  expect(new Set(slugs).size).toBe(slugs.length);
});

describe.each(MATCHES.map((m) => [m.slug, m] as const))("%s", (_, match) => {
  for (const side of ["homePlayers", "awayPlayers"] as const) {
    test(`${side} is a plausible XI`, () => {
      const players = match[side];
      expect(players).toHaveLength(11);
      expect(players.filter((p) => p.position === "GK")).toHaveLength(1);
      expect(new Set(players.map((p) => p.number)).size).toBe(11);
      expect(new Set(players.map((p) => p.name)).size).toBe(11);
    });
  }
});
