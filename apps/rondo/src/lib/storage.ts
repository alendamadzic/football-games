import { type Board, isBoard } from "./game/leaderboard";

// Per-browser conveniences. Storage can be blocked or full, so every access is
// allowed to fail quietly.
const LAST_BOARD_KEY = "rondo:lastBoard";
const NICKNAME_KEY = "rondo:nickname";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered, which is fine.
  }
}

/** The Arcade settings last played or viewed. */
export function loadLastBoard(): Board | null {
  try {
    const board: unknown = JSON.parse(read(LAST_BOARD_KEY) ?? "null");
    return isBoard(board) ? board : null;
  } catch {
    return null;
  }
}

export function saveLastBoard(board: Board): void {
  write(LAST_BOARD_KEY, JSON.stringify(board));
}

export function loadNickname(): string {
  return read(NICKNAME_KEY) ?? "";
}

export function saveNickname(name: string): void {
  write(NICKNAME_KEY, name);
}
