// Pure rules check for a finished Arcade chain. The browser scores runs as they
// are played, so nothing it reports is trusted until this has re-checked it.
import type {
  TmPlayerProfile,
  TmTransfersResponse,
} from "@football/transfermarkt";
import { collectCareerClubs, findCareerClub } from "../tm/career";
import { normalizeClubName } from "../tm/normalize";
import { normalizePosition, resolveNationality } from "./difficulty";
import type { GameRestrictions } from "./types";

export type SubmittedLink = {
  kind: "club" | "player";
  id: string;
  name: string;
};

export type PlayerRecord = {
  transfers: TmTransfersResponse;
  profile: TmPlayerProfile;
};

/** Far beyond any real run; bounds the lookups one submission can cause. */
export const MAX_CHAIN_LENGTH = 301;
const LOOKUPS_AT_ONCE = 4;

// Canonical Transfermarkt ids only, so "281" and "0281" can't both be used.
const TM_ID = /^[1-9]\d{0,9}$/;

/** True if the chain alternates from a club and never repeats a link. */
export function isWellFormed(chain: SubmittedLink[]): boolean {
  if (chain.length < 2 || chain.length > MAX_CHAIN_LENGTH) return false;
  const seen = new Set<string>();
  for (const [i, link] of chain.entries()) {
    if (link.kind !== (i % 2 === 0 ? "club" : "player")) return false;
    if (!TM_ID.test(link.id)) return false;
    const keys = [`${link.kind}:${link.id}`];
    if (link.kind === "club") {
      const name = normalizeClubName(link.name);
      if (name) keys.push(`name:${name}`);
    }
    if (keys.some((key) => seen.has(key))) return false;
    for (const key of keys) seen.add(key);
  }
  return true;
}

function meetsRestrictions(
  profile: TmPlayerProfile,
  { nationality, position }: GameRestrictions,
): boolean {
  // As in the game itself, missing data gets the benefit of the doubt.
  const nations = profile.citizenship ?? [];
  if (
    nationality &&
    nations.length > 0 &&
    !nations.some((n) => resolveNationality(n) === nationality)
  ) {
    return false;
  }
  const positions = [profile.position?.main, ...(profile.position?.other ?? [])]
    .map((p) => normalizePosition(p ?? null))
    .filter((p) => p !== null);
  return !position || positions.length === 0 || positions.includes(position);
}

/**
 * Re-checks every link of a well-formed chain. Returns the starting club's name
 * as the API spells it, or null if any link is wrong. Lets lookup failures
 * throw, so an outage is never mistaken for a wrong answer.
 */
export async function verifyChain(
  chain: SubmittedLink[],
  restrictions: GameRestrictions,
  lookup: (playerId: string) => Promise<PlayerRecord>,
): Promise<{ seedName: string } | null> {
  let seedName = chain[0].name;
  const players: number[] = [];
  for (let i = 1; i < chain.length; i += 2) players.push(i);

  const check = async (i: number): Promise<boolean> => {
    const { transfers, profile } = await lookup(chain[i].id);
    const career = collectCareerClubs(transfers, profile);
    const from = findCareerClub(career, chain[i - 1]);
    if (!from) return false;
    if (i === 1) seedName = from.name;
    const to = chain[i + 1];
    if (to && !findCareerClub(career, to)) return false;
    return meetsRestrictions(profile, restrictions);
  };

  for (let i = 0; i < players.length; i += LOOKUPS_AT_ONCE) {
    const batch = players.slice(i, i + LOOKUPS_AT_ONCE);
    if ((await Promise.all(batch.map(check))).includes(false)) return null;
  }
  return { seedName };
}
