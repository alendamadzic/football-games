import { clubBadgeUrl } from "@football/transfermarkt";
import { ConvexError, v } from "convex/values";
import {
  type Board,
  boardKey,
  cleanNickname,
  LEADERBOARD_SIZE,
} from "../src/lib/game/leaderboard";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  mutation,
  type QueryCtx,
  query,
} from "./_generated/server";
import { randomCode } from "./codes";
import { arcadeTimer, board, restrictions, startingClub } from "./schema";

const CHALLENGE_CODE_LENGTH = 6;

/** Where a score sits on its board. */
export type Standing = {
  score: number;
  /** The place this score earns, or null if it misses the board. */
  rank: number | null;
  /** Score needed for the last place on a full board; null while it has room. */
  scoreToEnter: number | null;
  /** This device's best claimed score here, if it already has a place. */
  previousBest: number | null;
};

function runBoard(run: Doc<"runs">): Board {
  return {
    timer: run.timer,
    nationality: run.restrictions.nationality !== null,
    position: run.restrictions.position !== null,
  };
}

function topEntries(ctx: QueryCtx, key: string, limit: number) {
  return ctx.db
    .query("entries")
    .withIndex("by_board_and_negScore", (q) => q.eq("board", key))
    .take(limit);
}

function ownEntry(ctx: QueryCtx, key: string, deviceId: string) {
  return ctx.db
    .query("entries")
    .withIndex("by_board_and_deviceId", (q) =>
      q.eq("board", key).eq("deviceId", deviceId),
    )
    .unique();
}

async function standingFor(
  ctx: QueryCtx,
  run: Doc<"runs">,
  score: number,
): Promise<Standing> {
  const key = boardKey(runBoard(run));
  // One spare, because the player's own older entry doesn't count against them.
  const rivals = (await topEntries(ctx, key, LEADERBOARD_SIZE + 1))
    .filter((entry) => entry.deviceId !== run.deviceId)
    .slice(0, LEADERBOARD_SIZE);
  // Whoever set a score first keeps the higher place.
  const ahead = rivals.filter((entry) => -entry.negScore >= score).length;
  const last = rivals[LEADERBOARD_SIZE - 1];
  const own = await ownEntry(ctx, key, run.deviceId);
  return {
    score,
    rank: ahead < LEADERBOARD_SIZE ? ahead + 1 : null,
    scoreToEnter: last ? -last.negScore + 1 : null,
    previousBest: own ? -own.negScore : null,
  };
}

async function scoredRun(
  ctx: MutationCtx,
  runId: Id<"runs">,
  deviceId: string,
) {
  const run = await ctx.db.get("runs", runId);
  if (!run || run.deviceId !== deviceId || run.score === null) {
    throw new ConvexError("This run hasn't been scored");
  }
  return { run, score: run.score };
}

/** Rows for one board. Never exposes device ids: they act as credentials. */
async function boardRows(ctx: QueryCtx, key: string, deviceId: string | null) {
  const entries = await topEntries(ctx, key, LEADERBOARD_SIZE);
  return entries.map((entry) => ({
    id: entry._id,
    name: entry.name,
    score: -entry.negScore,
    isYou: entry.deviceId === deviceId,
  }));
}

export const top = query({
  args: { board, deviceId: v.union(v.string(), v.null()) },
  handler: (ctx, args) => boardRows(ctx, boardKey(args.board), args.deviceId),
});

/** Opens a run as play starts, fixing its settings and starting club. */
export const startRun = mutation({
  args: {
    deviceId: v.string(),
    timer: arcadeTimer,
    restrictions,
    seed: startingClub,
  },
  handler: (ctx, args) =>
    ctx.db.insert("runs", { ...args, startedAt: Date.now(), score: null }),
});

export const getOwnRun = internalQuery({
  args: { runId: v.id("runs"), deviceId: v.string() },
  handler: async (ctx, { runId, deviceId }) => {
    const run = await ctx.db.get("runs", runId);
    return run?.deviceId === deviceId ? run : null;
  },
});

export const recordScore = internalMutation({
  args: { runId: v.id("runs"), score: v.number(), seedName: v.string() },
  handler: async (ctx, { runId, score, seedName }) => {
    const run = await ctx.db.get("runs", runId);
    if (!run) throw new Error("Run not found");
    if (run.score === null) {
      await ctx.db.patch("runs", runId, {
        score,
        seed: { id: run.seed.id, name: seedName },
      });
    }
    return standingFor(ctx, run, run.score ?? score);
  },
});

/** Puts a scored run on its board, replacing the player's lower score. */
export const claim = mutation({
  args: { runId: v.id("runs"), deviceId: v.string(), name: v.string() },
  handler: async (ctx, { runId, deviceId, name: rawName }) => {
    const name = cleanNickname(rawName);
    if (!name) throw new ConvexError("Enter a name for the leaderboard");
    const { run, score } = await scoredRun(ctx, runId, deviceId);
    const key = boardKey(runBoard(run));
    const own = await ownEntry(ctx, key, deviceId);

    if (own?.runId === runId) {
      await ctx.db.patch("entries", own._id, { name });
    } else {
      const { rank } = await standingFor(ctx, run, score);
      if (rank === null) throw new ConvexError("This run missed the Top 20");
      if (own && -own.negScore >= score) {
        throw new ConvexError("You already have a better score here");
      }
      // Insert afresh, so a tie ranks by when this score was set.
      if (own) await ctx.db.delete("entries", own._id);
      await ctx.db.insert("entries", {
        board: key,
        negScore: -score,
        deviceId,
        name,
        runId,
      });
    }
    return boardRows(ctx, key, deviceId);
  },
});

function challengeByCode(ctx: QueryCtx, code: string) {
  return ctx.db
    .query("challenges")
    .withIndex("by_code", (q) => q.eq("code", code.toUpperCase()))
    .unique();
}

/** Returns the share code for a scored run, creating it the first time. */
export const createChallenge = mutation({
  args: { runId: v.id("runs"), deviceId: v.string(), name: v.string() },
  handler: async (ctx, { runId, deviceId, name }) => {
    const { run, score } = await scoredRun(ctx, runId, deviceId);
    const existing = await ctx.db
      .query("challenges")
      .withIndex("by_runId", (q) => q.eq("runId", runId))
      .unique();
    if (existing) return existing.code;

    let code = randomCode(CHALLENGE_CODE_LENGTH);
    while (await challengeByCode(ctx, code)) {
      code = randomCode(CHALLENGE_CODE_LENGTH);
    }
    const rows = await topEntries(
      ctx,
      boardKey(runBoard(run)),
      LEADERBOARD_SIZE,
    );
    const index = rows.findIndex((entry) => entry.runId === runId);
    await ctx.db.insert("challenges", {
      code,
      runId,
      name: cleanNickname(name) || "A friend",
      score,
      rank: index === -1 ? null : index + 1,
      timer: run.timer,
      restrictions: run.restrictions,
      seed: run.seed,
    });
    return code;
  },
});

export const getChallenge = query({
  args: { code: v.string() },
  handler: async (ctx, { code }) => {
    const challenge = await challengeByCode(ctx, code);
    if (!challenge) return null;
    const { name, score, rank, timer, restrictions, seed } = challenge;
    return {
      code: challenge.code,
      name,
      score,
      rank,
      timer,
      restrictions,
      seed: { ...seed, badge: clubBadgeUrl(seed.id) },
    };
  },
});
