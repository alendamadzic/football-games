import { cacheLife, cacheTag } from "next/cache";
import { api } from "../../convex/_generated/api";
import { getConvexHttpClient } from "./convex-server";
import type { Match } from "./types";

// Today's match is the same for all users and changes at midnight UTC. `day`
// (a UTC date string) is part of the cache key, so a new day never reuses the
// previous day's entry. The lifetime is short because Convex picks the match by
// its own clock: if it is a few seconds behind at midnight, the previous match
// lands under the new day's key and has to clear quickly. Tagged for manual
// invalidation; the tag also has to use `day`, because Next can leave unused
// arguments out of the cache key.
export async function getMatchForDay(day: string): Promise<Match | null> {
  "use cache";
  cacheTag("daily-match", `daily-match-${day}`);
  cacheLife("minutes");

  const client = getConvexHttpClient();
  if (!client) return null;

  const match = await client.query(api.matches.getTodaysMatch, {});
  return (match as Match | null) ?? null;
}
