"use client";

import { Button } from "@football/ui/components/button";
import { useQuery } from "convex/react";
import { Loader2, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Segmented } from "@/components/game/segmented";
import { useDeviceId } from "@/hooks/use-device-id";
import {
  ARCADE_TIMER_OPTIONS,
  type Board,
  DEFAULT_BOARD,
  LEADERBOARD_SIZE,
} from "@/lib/game/leaderboard";
import { loadLastBoard, saveLastBoard } from "@/lib/storage";
import { api } from "../../../convex/_generated/api";
import { BoardRows, Podium } from "./board-rows";

const OFF_ON = [
  { label: "Off", value: false },
  { label: "On", value: true },
] as const;

/** Browser-only (see leaderboard-view-lazy): reads localStorage and Convex. */
export function LeaderboardView() {
  const [board, setBoard] = useState<Board>(
    () => loadLastBoard() ?? DEFAULT_BOARD,
  );
  const deviceId = useDeviceId();
  const rows = useQuery(api.leaderboard.top, { board, deviceId });

  function update(change: Partial<Board>) {
    const next = { ...board, ...change };
    setBoard(next);
    // Arcade setup opens on the same settings, so "Play" matches this board.
    saveLastBoard(next);
  }

  const open = rows ? LEADERBOARD_SIZE - rows.length : 0;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-5 rounded-xl border bg-card p-5 shadow-sm">
        <Filter label="Answer timer">
          <Segmented
            options={ARCADE_TIMER_OPTIONS}
            value={board.timer}
            onChange={(timer) => update({ timer })}
          />
        </Filter>
        <div className="flex flex-wrap gap-x-10 gap-y-5">
          <Filter label="Nationality">
            <Segmented
              options={OFF_ON}
              value={board.nationality}
              onChange={(nationality) => update({ nationality })}
            />
          </Filter>
          <Filter label="Position">
            <Segmented
              options={OFF_ON}
              value={board.position}
              onChange={(position) => update({ position })}
            />
          </Filter>
        </div>
      </div>

      {rows === undefined ? (
        <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Loading the board…
        </div>
      ) : (
        <>
          {rows.length > 0 && (
            <div className="flex flex-col gap-4">
              <Podium rows={rows} />
              <BoardRows rows={rows} from={3} />
            </div>
          )}
          <div className="flex flex-col items-center gap-4 text-center">
            {rows.length === 0 ? (
              <div>
                <h2 className="font-heading text-3xl uppercase">
                  Nobody here yet
                </h2>
                <p className="mt-2 text-muted-foreground">
                  Play these settings and first place is yours.
                </p>
              </div>
            ) : (
              open > 0 && (
                <p className="text-sm text-muted-foreground">
                  {open === 1 ? "1 place" : `${open} places`} still open.
                </p>
              )
            )}
            <Button
              size="lg"
              nativeButton={false}
              render={<Link href="/arcade" />}
            >
              <Play aria-hidden />
              Play these settings
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Filter({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-heading text-xs tracking-widest uppercase">
        {label}
      </legend>
      {children}
    </fieldset>
  );
}
