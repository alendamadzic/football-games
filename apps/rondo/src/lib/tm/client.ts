import {
  clubBadgeUrl,
  getJerseyNumbers as tmGetJerseyNumbers,
  getPlayerProfile as tmGetPlayerProfile,
  getPlayerTransfers as tmGetPlayerTransfers,
  searchClubs as tmSearchClubs,
  searchPlayers as tmSearchPlayers,
} from "@football/transfermarkt";
import { cacheLife, cacheTag } from "next/cache";
import { collectCareerClubs, isNonSeniorClub } from "./career";
import { normalizeClubName } from "./normalize";
import type { CareerClub, ClubResult, PlayerResult } from "./types";

export { normalizeClubName };

/** Autocomplete: search clubs by (partial) name. Cached for a day. */
export async function searchTeams(query: string): Promise<ClubResult[]> {
  "use cache";
  cacheLife("days");
  cacheTag("tm-teams", `tm-teams-${query.toLowerCase()}`);

  const data = await tmSearchClubs(query);
  return (data.results ?? [])
    .filter((t) => !isNonSeniorClub(t.name))
    .map((t) => ({
      id: t.id,
      name: t.name,
      badge: clubBadgeUrl(t.id),
      league: null,
      country: t.country ?? null,
    }));
}

/** Autocomplete: search players by (partial) name. Cached for a day. */
export async function searchPlayers(query: string): Promise<PlayerResult[]> {
  "use cache";
  cacheLife("days");
  cacheTag("tm-players", `tm-players-${query.toLowerCase()}`);

  const data = await tmSearchPlayers(query);
  return (data.results ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    teamId: p.club?.id ?? null,
    teamName: p.club?.name ?? null,
    position: p.position ?? null,
    nationality: p.nationalities?.[0] ?? null,
  }));
}

/**
 * The full set of clubs a player has been part of, derived from their
 * complete transfer history plus current club. Cached aggressively as career
 * history is near-static.
 */
export async function getPlayerClubs(playerId: string): Promise<CareerClub[]> {
  "use cache";
  cacheLife("weeks");
  cacheTag("tm-career", `tm-career-${playerId}`);

  // Either lookup may fail; use whatever the other one knows.
  const [transfers, profile] = await Promise.all([
    tmGetPlayerTransfers(playerId).catch(() => null),
    tmGetPlayerProfile(playerId).catch(() => null),
  ]);
  return collectCareerClubs(transfers, profile);
}

/**
 * Returns the jersey number a player wore at a specific club, or null if
 * unavailable. Used as a non-blocking UI enhancement on player chain cards.
 */
export async function getJerseyNumber(
  playerId: string,
  clubId: string,
): Promise<number | null> {
  "use cache";
  cacheLife("weeks");
  cacheTag("tm-jersey", `tm-jersey-${playerId}`);

  const data = await tmGetJerseyNumbers(playerId);

  // Jersey numbers are returned most-recent-first; take the first match.
  const entry = (data.jerseyNumbers ?? []).find((j) => j.club === clubId);
  return entry?.jerseyNumber ?? null;
}
