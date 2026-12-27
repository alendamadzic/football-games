/// <reference types="bun" />
import { afterAll, beforeEach, expect, setSystemTime, test } from "bun:test";
import type { FunctionReturnType } from "convex/server";
import { convexTest } from "convex-test";
import type { Board } from "../src/lib/game/leaderboard";
import type { SubmittedLink } from "../src/lib/game/verify-chain";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = {
  "./_generated/api.js": () => import("./_generated/api.js"),
  "./leaderboard.ts": () => import("./leaderboard"),
  "./seed.ts": () => import("./seed"),
  "./verify.ts": () => import("./verify"),
};

// A tiny Transfermarkt: player n has played for clubs n and n + 1, so clubs
// and players 1, 2, 3… link up in order. Every player is Belgian.
const realFetch = globalThis.fetch;
let apiDown = false;
const club = (n: number) => ({ id: String(n), name: `Club ${n}X` });
globalThis.fetch = (async (input: string) => {
  if (apiDown) return new Response(null, { status: 503 });
  const [, id, kind] = String(input).match(/players\/(\d+)\/(\w+)/) ?? [];
  const n = Number(id);
  return Response.json(
    kind === "transfers"
      ? { id, transfers: [{ clubFrom: club(n), clubTo: club(n + 1) }] }
      : { id, club: null, citizenship: ["Belgium"], position: { main: null } },
  );
}) as unknown as typeof fetch;

const OPEN: Board = { timer: 60, nationality: false, position: false };

function chainOf(score: number): SubmittedLink[] {
  return Array.from({ length: score + 1 }, (_, i) => {
    const n = Math.floor(i / 2) + 1;
    return i % 2 === 0
      ? { kind: "club", ...club(n) }
      : { kind: "player", id: String(n), name: `Player ${n}` };
  });
}

function setup() {
  const t = convexTest(schema, modules);
  async function play(
    deviceId: string,
    chain: SubmittedLink[],
    { nationality = null as string | null, seconds = 600 } = {},
  ) {
    const runId = await t.mutation(api.leaderboard.startRun, {
      deviceId,
      timer: 60,
      restrictions: { nationality, position: null },
      seed: club(1),
    });
    setSystemTime(new Date(Date.now() + seconds * 1000));
    const result = await t.action(api.verify.finishRun, {
      runId,
      deviceId,
      chain,
    });
    return { runId, result };
  }
  async function playAndClaim(deviceId: string, score: number) {
    const { runId } = await play(deviceId, chainOf(score));
    await t.mutation(api.leaderboard.claim, {
      runId,
      deviceId,
      name: deviceId,
    });
    return runId;
  }
  type Rows = FunctionReturnType<typeof api.leaderboard.top>;
  const top = (board = OPEN): Promise<Rows> =>
    t.query(api.leaderboard.top, { board, deviceId: null });
  return { t, play, playAndClaim, top };
}

beforeEach(() => {
  apiDown = false;
});
afterAll(() => {
  globalThis.fetch = realFetch;
  setSystemTime();
});

test("ranks runs by score, with the earlier run ahead on a tie", async () => {
  const { playAndClaim, top } = setup();
  await playAndClaim("ann", 4);
  await playAndClaim("bea", 7);
  await playAndClaim("cat", 4);
  expect((await top()).map((r) => [r.name, r.score])).toEqual([
    ["bea", 7],
    ["ann", 4],
    ["cat", 4],
  ]);
});

test("keeps one place per player: their best", async () => {
  const { t, play, playAndClaim, top } = setup();
  await playAndClaim("ann", 4);
  await playAndClaim("ann", 6);
  const { runId, result } = await play("ann", chainOf(5));
  expect(result).toMatchObject({ standing: { rank: 1, previousBest: 6 } });
  await expect(
    t.mutation(api.leaderboard.claim, { runId, deviceId: "ann", name: "ann" }),
  ).rejects.toThrow("better score");
  expect((await top()).map((r) => r.score)).toEqual([6]);
});

test("says how far a run is from a full board", async () => {
  const { t, play, playAndClaim, top } = setup();
  for (let i = 0; i < 20; i++) await playAndClaim(`p${i}`, 5);
  const { runId, result } = await play("late", chainOf(5));
  expect(result).toMatchObject({ standing: { rank: null, scoreToEnter: 6 } });
  await expect(
    t.mutation(api.leaderboard.claim, { runId, deviceId: "late", name: "x" }),
  ).rejects.toThrow("missed");
  await playAndClaim("late", 6);
  const rows = await top();
  expect(rows).toHaveLength(20);
  expect(rows[0].name).toBe("late");
});

test("groups restricted runs by toggle, not by the nationality drawn", async () => {
  const { t, play, top } = setup();
  const { runId } = await play("ann", chainOf(3), { nationality: "Belgian" });
  await t.mutation(api.leaderboard.claim, {
    runId,
    deviceId: "ann",
    name: "Ann",
  });
  expect(await top()).toHaveLength(0);
  expect(await top({ ...OPEN, nationality: true })).toHaveLength(1);
});

test("rejects chains that break the rules", async () => {
  const { play } = setup();
  const good = chainOf(5);
  const wrongLink = good.with(3, { kind: "player", id: "9", name: "Nope" });
  const repeated = [...good.slice(0, 4), good[2]];
  const disguised = good.with(2, { ...good[2], id: "02" });
  const otherStart = good.slice(2);
  for (const chain of [wrongLink, repeated, disguised, otherStart]) {
    expect((await play("ann", chain)).result.status).toBe("rejected");
  }
  const tooFast = await play("ann", good, { seconds: 2 });
  expect(tooFast.result.status).toBe("rejected");
  const wrongNation = await play("ann", good, { nationality: "Dutch" });
  expect(wrongNation.result.status).toBe("rejected");
});

test("an outage can be retried rather than costing the run", async () => {
  const { t, play } = setup();
  apiDown = true;
  const { runId, result } = await play("ann", chainOf(3));
  expect(result.status).toBe("unavailable");
  apiDown = false;
  const retry = await t.action(api.verify.finishRun, {
    runId,
    deviceId: "ann",
    chain: chainOf(3),
  });
  expect(retry.status).toBe("verified");
});

test("another device can't claim or share a run", async () => {
  const { t, play } = setup();
  const { runId } = await play("ann", chainOf(3));
  const args = { runId, deviceId: "eve", name: "Eve" };
  await expect(t.mutation(api.leaderboard.claim, args)).rejects.toThrow();
  await expect(
    t.mutation(api.leaderboard.createChallenge, args),
  ).rejects.toThrow();
});

test("a challenge carries the same start and settings", async () => {
  const { t, playAndClaim } = setup();
  const runId = await playAndClaim("ann", 4);
  const args = { runId, deviceId: "ann", name: "Ann" };
  const code = await t.mutation(api.leaderboard.createChallenge, args);
  expect(await t.mutation(api.leaderboard.createChallenge, args)).toBe(code);
  expect(
    await t.query(api.leaderboard.getChallenge, { code: code.toLowerCase() }),
  ).toMatchObject({ name: "Ann", score: 4, rank: 1, timer: 60, seed: club(1) });
});

test("seeding fills every board, repeats safely and clears cleanly", async () => {
  const { t, playAndClaim, top } = setup();
  await playAndClaim("real", 9);
  await t.mutation(internal.seed.fill, {});
  await t.mutation(internal.seed.fill, {});

  for (const timer of [30, 60, 180, 300, 600, "dynamic"] as const) {
    for (const nationality of [false, true]) {
      for (const position of [false, true]) {
        const rows = await top({ timer, nationality, position });
        const names = rows.map((row) => row.name);
        expect(names).toContain("Samson");
        expect(names).toContain("Mario");
        expect(new Set(names).size).toBe(names.length);
        expect(names.length).toBeLessThan(20);
      }
    }
  }

  await t.mutation(internal.seed.clear, {});
  expect((await top()).map((row) => row.name)).toEqual(["real"]);
});
