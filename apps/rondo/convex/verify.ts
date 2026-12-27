"use node";

import { getPlayerProfile, getPlayerTransfers } from "@football/transfermarkt";
import { v } from "convex/values";
import { isWellFormed, verifyChain } from "../src/lib/game/verify-chain";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { action } from "./_generated/server";
import type { Standing } from "./leaderboard";

/** Nobody searches, picks and confirms an answer faster than this. */
const MIN_MS_PER_LINK = 1000;

type FinishResult =
  | { status: "verified"; standing: Standing }
  | { status: "rejected" }
  /** The football database couldn't be reached, so it's worth retrying. */
  | { status: "unavailable" };

/** Re-checks a finished run and, if it holds up, scores it. */
export const finishRun = action({
  args: {
    runId: v.id("runs"),
    deviceId: v.string(),
    chain: v.array(
      v.object({
        kind: v.union(v.literal("club"), v.literal("player")),
        id: v.string(),
        name: v.string(),
      }),
    ),
  },
  handler: async (ctx, { runId, deviceId, chain }): Promise<FinishResult> => {
    const run: Doc<"runs"> | null = await ctx.runQuery(
      internal.leaderboard.getOwnRun,
      { runId, deviceId },
    );
    if (!run) return { status: "rejected" };

    let score = run.score;
    let seedName = run.seed.name;
    if (score === null) {
      score = chain.length - 1;
      if (
        !isWellFormed(chain) ||
        chain[0].id !== run.seed.id ||
        Date.now() - run.startedAt < score * MIN_MS_PER_LINK
      ) {
        return { status: "rejected" };
      }
      try {
        const options = { attempts: 2 };
        const verified = await verifyChain(
          chain,
          run.restrictions,
          async (playerId) => {
            const [transfers, profile] = await Promise.all([
              getPlayerTransfers(playerId, options),
              getPlayerProfile(playerId, options),
            ]);
            return { transfers, profile };
          },
        );
        if (!verified) return { status: "rejected" };
        seedName = verified.seedName;
      } catch (error) {
        console.error("Couldn't check run", runId, error);
        return { status: "unavailable" };
      }
    }

    const standing: Standing = await ctx.runMutation(
      internal.leaderboard.recordScore,
      { runId, score, seedName },
    );
    return { status: "verified", standing };
  },
});
