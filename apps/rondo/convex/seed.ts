import {
  ARCADE_TIMER_OPTIONS,
  type Board,
  boardKey,
} from "../src/lib/game/leaderboard";
import { internalMutation, type MutationCtx } from "./_generated/server";

/**
 * Made-up leaderboard entries, so the boards aren't empty before real players
 * arrive. From apps/rondo:
 *
 *   bunx convex run seed:fill    add them (safe to repeat)
 *   bunx convex run seed:clear   remove them, leaving real scores alone
 *
 * Both act on the dev deployment; add --prod for the live one.
 */

// Real device ids are UUIDs, so this prefix marks every seeded row.
const SEED_PREFIX = "seed-";
const SEED_PREFIX_END = "seed."; // "." sorts straight after "-"

// Boards with fewer places use the first few names, so keep favourites on top.
const NAMES = [
  "Samson",
  "Mario",
  "Lotte",
  "Priya",
  "Wout",
  "Niamh",
  "Teo",
  "Elif",
  "Oskar",
  "Sofia",
  "Yusuf",
  "Marek",
];

// Best first, for a 1m board with no restrictions.
const SCORES = [17, 14, 13, 11, 10, 8, 8, 7, 5, 4, 3, 2];

const TIMER_FACTOR: Record<Board["timer"], number> = {
  30: 0.7,
  60: 1,
  180: 1.2,
  300: 1.3,
  600: 1.4,
  dynamic: 0.85,
};

const BOARDS: Board[] = ARCADE_TIMER_OPTIONS.flatMap(({ value: timer }) =>
  [false, true].flatMap((nationality) =>
    [false, true].map((position) => ({ timer, nationality, position })),
  ),
);

/** Restricted games are harder and rarer: lower scores, more open places. */
function seedRows(board: Board, boardIndex: number) {
  const restrictions = Number(board.nationality) + Number(board.position);
  const count = [12, 8, 5][restrictions];
  const factor = TIMER_FACTOR[board.timer] * [1, 0.7, 0.5][restrictions];
  return SCORES.slice(0, count).map((score, i) => ({
    // Shift the order on each board, so the same name isn't always first.
    name: NAMES[(i + boardIndex) % count],
    score: Math.max(1, Math.round(score * factor)),
  }));
}

async function clearSeeds(ctx: MutationCtx): Promise<number> {
  let removed = 0;
  for (const board of BOARDS) {
    const entries = await ctx.db
      .query("entries")
      .withIndex("by_board_and_deviceId", (q) =>
        q
          .eq("board", boardKey(board))
          .gte("deviceId", SEED_PREFIX)
          .lt("deviceId", SEED_PREFIX_END),
      )
      .take(NAMES.length);
    for (const entry of entries) {
      await ctx.db.delete("runs", entry.runId);
      await ctx.db.delete("entries", entry._id);
      removed++;
    }
  }
  return removed;
}

export const fill = internalMutation({
  args: {},
  handler: async (ctx) => {
    await clearSeeds(ctx);
    let added = 0;
    for (const [boardIndex, board] of BOARDS.entries()) {
      for (const { name, score } of seedRows(board, boardIndex)) {
        const deviceId = `${SEED_PREFIX}${name}`;
        const runId = await ctx.db.insert("runs", {
          deviceId,
          timer: board.timer,
          restrictions: {
            nationality: board.nationality ? "Belgian" : null,
            position: board.position ? "Midfielder" : null,
          },
          seed: { id: "610", name: "Ajax Amsterdam" },
          startedAt: Date.now(),
          score,
        });
        await ctx.db.insert("entries", {
          board: boardKey(board),
          negScore: -score,
          deviceId,
          name,
          runId,
        });
        added++;
      }
    }
    return { boards: BOARDS.length, added };
  },
});

export const clear = internalMutation({
  args: {},
  handler: async (ctx) => ({ removed: await clearSeeds(ctx) }),
});
