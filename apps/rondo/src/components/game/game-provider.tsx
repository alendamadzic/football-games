"use client";

import { type ConvexReactClient, useConvex } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  createContext,
  type Dispatch,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { useDeviceId } from "@/hooks/use-device-id";
import { boardFromConfig } from "@/lib/game/leaderboard";
import { gameReducer } from "@/lib/game/reducer";
import type { GameAction, GameConfig, GameState, Mode } from "@/lib/game/types";
import { saveLastBoard } from "@/lib/storage";
import { getStartingClubAction, verifyLinkAction } from "@/lib/tm/actions";
import type { VerifyResult } from "@/lib/tm/types";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

/** An Arcade run the server is tracking for the leaderboard. */
export type RankedRun = {
  deviceId: string;
  /** Null when the run couldn't be registered, so it can't be ranked. */
  id: Promise<Id<"runs"> | null>;
};

export type Challenge = NonNullable<
  FunctionReturnType<typeof api.leaderboard.getChallenge>
>;

function emptyState(mode: Mode): GameState {
  return {
    phase: "setup",
    mode,
    config: {
      mode,
      turnSeconds: 300,
      lives: 1,
      playerNames: mode === "arcade" ? ["You"] : ["", ""],
      restrictions: { nationality: null, position: null },
    },
    chain: [],
    turnKind: "player",
    usedClubIds: [],
    usedClubNames: [],
    usedPlayerIds: [],
    players: [],
    activePlayerIndex: 0,
    score: 0,
    lastElimination: null,
    winnerId: null,
  };
}

export type GameContextValue = {
  state: GameState;
  mode: Mode;
  dispatch: Dispatch<GameAction>;
  starting: boolean;
  startError: string | null;
  startGame: (config: GameConfig) => Promise<void>;
  resetToSetup: () => void;
  /** Verify a player↔club link. Memoized per (playerId, clubId) for the game. */
  verifyLink: (
    playerId: string,
    clubId: string,
    clubName: string,
  ) => Promise<VerifyResult>;

  /** Arcade only: the current run, when a leaderboard backend is configured. */
  run?: RankedRun | null;
  /** Arcade only: the shared run being played against, if any. */
  challenge?: Challenge;

  // --- Online extensions (local/arcade providers supply the defaults below) ---
  /** True when state is driven by a Convex room rather than a local reducer. */
  isOnline: boolean;
  /** Whether the local device owns the current turn. Always true offline. */
  isMyTurn: boolean;
  /** Whether the local device is the room host. Always true offline. */
  isHost: boolean;
  /** Host-only: force-fail the current (likely absent) player's turn. Online only. */
  skipTurn?: () => void;
  /** Host-only: start a fresh game with the same players. Online only. */
  rematch?: () => void;
};

// Exported so the online provider can publish to the same context, letting the
// shared game components consume either backend through useGame().
export const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({
  mode,
  challenge,
  children,
}: {
  mode: Mode;
  challenge?: Challenge;
  children: React.ReactNode;
}) {
  const [state, dispatch] = useReducer(gameReducer, mode, emptyState);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [run, setRun] = useState<RankedRun | null>(null);
  // Undefined when no backend is configured; Arcade then plays unranked.
  const convex = useConvex() as ConvexReactClient | undefined;
  const deviceId = useDeviceId();

  // Per-game cache of verification results so the same link never re-hits the API.
  const verifyCache = useRef(new Map<string, VerifyResult>());

  const startGame = useCallback(
    async (config: GameConfig) => {
      setStarting(true);
      setStartError(null);
      verifyCache.current.clear();
      try {
        const seed =
          challenge?.seed ?? (await getStartingClubAction(config.restrictions));
        if (!seed) {
          setStartError(
            "Couldn't reach the football database to pick a starting club. Check your connection and try again.",
          );
          return;
        }
        const board = boardFromConfig(config);
        if (board) {
          saveLastBoard(board);
          setRun(
            convex && deviceId
              ? {
                  deviceId,
                  // Not awaited: a slow backend must never hold up the game.
                  id: convex
                    .mutation(api.leaderboard.startRun, {
                      deviceId,
                      timer: board.timer,
                      restrictions: config.restrictions,
                      seed: { id: seed.id, name: seed.name },
                    })
                    .catch(() => null),
                }
              : null,
          );
        }
        dispatch({
          type: "START",
          payload: {
            config,
            seed: { id: seed.id, name: seed.name, badge: seed.badge },
          },
        });
      } catch {
        setStartError(
          "Something went wrong starting the game. Please try again.",
        );
      } finally {
        setStarting(false);
      }
    },
    [challenge, convex, deviceId],
  );

  const resetToSetup = useCallback(() => {
    verifyCache.current.clear();
    dispatch({ type: "RESET" });
  }, []);

  const verifyLink = useCallback(
    async (playerId: string, clubId: string, clubName: string) => {
      const key = `${playerId}:${clubId}`;
      const cached = verifyCache.current.get(key);
      if (cached) return cached;
      const result = await verifyLinkAction(playerId, clubId, clubName);
      // Only cache deterministic outcomes — let transient errors retry.
      if (result.status !== "error") verifyCache.current.set(key, result);
      return result;
    },
    [],
  );

  const value = useMemo<GameContextValue>(
    () => ({
      state,
      mode,
      dispatch,
      starting,
      startError,
      startGame,
      resetToSetup,
      verifyLink,
      run,
      challenge,
      isOnline: false,
      isMyTurn: true,
      isHost: true,
    }),
    [
      state,
      mode,
      starting,
      startError,
      startGame,
      resetToSetup,
      verifyLink,
      run,
      challenge,
    ],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame must be used within GameProvider");
  return ctx;
}
