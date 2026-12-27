// Framework-free career helpers, shared by the Next.js data layer (client.ts)
// and the Convex score check. Relative imports only: the Convex bundler
// doesn't resolve the app's "@/" alias.
import type {
  TmPlayerProfile,
  TmTransfersResponse,
} from "@football/transfermarkt";
import { normalizeClubName } from "./normalize";
import type { CareerClub } from "./types";

// Matches youth, reserve, B-team, and other non-senior suffixes/patterns.
const NON_SENIOR_PATTERN =
  /\b(u\d{2}|under[-\s]?\d{2}|reserve|reserves|youth|academy|development|b\s*team|castilla|filial)\b|\s[bbc]\s*$|\s(ii|iii|iv|v)\s*$/i;

// Matches women's/girls' team name indicators across multiple languages.
const WOMENS_PATTERN =
  /\b(women|womens|ladies|girls|female|femenin[ao]|feminin[ae]|feminino|dames|frauen|femmes|mujer|naiset)\b/i;

export function isNonSeniorClub(name: string): boolean {
  return NON_SENIOR_PATTERN.test(name) || WOMENS_PATTERN.test(name);
}

/** Every senior club in a player's transfer history, plus their current one. */
export function collectCareerClubs(
  transfers: TmTransfersResponse | null,
  profile: TmPlayerProfile | null,
): CareerClub[] {
  const clubs = new Map<string, CareerClub>();
  const addClub = (club: { id?: string; name?: string } | null | undefined) => {
    if (!club?.id || !club.name || isNonSeniorClub(club.name)) return;
    clubs.set(club.id, { id: club.id, name: club.name });
  };

  // Both legs of each transfer.
  for (const t of transfers?.transfers ?? []) {
    addClub(t.clubFrom);
    addClub(t.clubTo);
  }
  // Current club: catches one-club players with no transfer history.
  addClub(profile?.club);

  return [...clubs.values()];
}

/**
 * Finds a club in a career by id OR normalized name, because the same club can
 * carry different ids across endpoints.
 */
export function findCareerClub(
  career: CareerClub[],
  club: { id: string; name: string },
): CareerClub | undefined {
  const target = normalizeClubName(club.name);
  return (
    career.find((c) => c.id === club.id) ??
    career.find((c) => normalizeClubName(c.name) === target)
  );
}
