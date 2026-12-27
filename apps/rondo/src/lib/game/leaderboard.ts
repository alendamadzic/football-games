// Pure and dependency-free: shared by the app and the Convex functions.
import type { GameConfig } from "./types";

export const LEADERBOARD_SIZE = 20;
export const NICKNAME_MAX_LENGTH = 20;

/** Arcade's timer choices. Each one is its own set of leaderboards. */
export const ARCADE_TIMER_OPTIONS = [
  { label: "30s", value: 30 },
  { label: "1m", value: 60 },
  { label: "3m", value: 180 },
  { label: "5m", value: 300 },
  { label: "10m", value: 600 },
  { label: "Dynamic", value: "dynamic" },
] as const;

export type ArcadeTimer = (typeof ARCADE_TIMER_OPTIONS)[number]["value"];

/**
 * What makes two runs comparable: the timer, and whether each restriction was
 * switched on. Which nationality or position came up is deliberately ignored.
 */
export type Board = {
  timer: ArcadeTimer;
  nationality: boolean;
  position: boolean;
};

export const DEFAULT_BOARD: Board = {
  timer: 60,
  nationality: false,
  position: false,
};

export function boardKey({ timer, nationality, position }: Board): string {
  return `${timer}|${nationality ? "nat" : "-"}|${position ? "pos" : "-"}`;
}

export function isArcadeTimer(value: unknown): value is ArcadeTimer {
  return ARCADE_TIMER_OPTIONS.some((option) => option.value === value);
}

export function isBoard(value: unknown): value is Board {
  if (typeof value !== "object" || value === null) return false;
  const board = value as Partial<Board>;
  return (
    isArcadeTimer(board.timer) &&
    typeof board.nationality === "boolean" &&
    typeof board.position === "boolean"
  );
}

/** The board an Arcade config plays on, or null if it can't be ranked. */
export function boardFromConfig(config: GameConfig): Board | null {
  if (config.mode !== "arcade" || !isArcadeTimer(config.turnSeconds)) {
    return null;
  }
  return {
    timer: config.turnSeconds,
    nationality: config.restrictions.nationality !== null,
    position: config.restrictions.position !== null,
  };
}

export function timerLabel(timer: ArcadeTimer): string {
  return ARCADE_TIMER_OPTIONS.find((o) => o.value === timer)?.label ?? "";
}

/** Trims, collapses whitespace and caps the length. Empty means invalid. */
export function cleanNickname(raw: string): string {
  return Array.from(raw.replace(/[\p{C}\s]+/gu, " ").trim())
    .slice(0, NICKNAME_MAX_LENGTH)
    .join("")
    .trim();
}

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suffix}`;
}

export function pluralLinks(n: number): string {
  return n === 1 ? "1 link" : `${n} links`;
}
