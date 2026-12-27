import "server-only";

import { fetchQuery } from "convex/nextjs";
import { cacheLife } from "next/cache";
import { api } from "../../convex/_generated/api";

async function loadChallenge(code: string) {
  "use cache";
  const challenge = await fetchQuery(api.leaderboard.getChallenge, { code });
  // Challenges never change once shared, but a missing one may yet appear.
  if (challenge) cacheLife("weeks");
  else cacheLife("seconds");
  return challenge;
}

/** The shared run behind a /c/[code] link, or null if there isn't one. */
export async function getChallenge(code: string) {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) return null;
  try {
    return await loadChallenge(code.toUpperCase());
  } catch (error) {
    console.error("Couldn't load challenge", error);
    return null;
  }
}
