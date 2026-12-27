"use client";

import { Button } from "@football/ui/components/button";
import { Loader2, Swords, TriangleAlert } from "lucide-react";
import { type Challenge, useGame } from "@/components/game/game-provider";
import { ordinal, timerLabel } from "@/lib/game/leaderboard";

/** Takes the place of match setup when a run was opened from a shared link. */
export function ChallengeIntro({ challenge }: { challenge: Challenge }) {
  const { startGame, starting, startError } = useGame();
  const { name, score, rank, timer, restrictions, seed } = challenge;

  const settings = [
    `${timerLabel(timer)} timer`,
    restrictions.nationality && `${restrictions.nationality} players only`,
    restrictions.position && `${restrictions.position}s only`,
  ].filter(Boolean);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-4 py-10 text-center sm:py-14">
      <div>
        <p className="font-heading text-sm tracking-widest text-primary uppercase">
          Arcade challenge
        </p>
        <h1 className="mt-1 font-heading text-4xl break-words uppercase sm:text-5xl">
          {name} challenged you
        </h1>
      </div>
      <div>
        <p className="font-heading text-8xl leading-none text-primary tabular">
          {score}
        </p>
        <p className="mt-2 text-muted-foreground">
          {score === 1 ? "link" : "links"} to beat
          {rank !== null && `, ${ordinal(rank)} on the leaderboard when shared`}
        </p>
      </div>
      <div className="w-full rounded-xl border bg-card p-5 shadow-sm">
        <p className="text-sm text-muted-foreground">You both start from</p>
        <p className="mt-1 font-heading text-3xl uppercase">{seed.name}</p>
        <p className="mt-2 text-sm">{settings.join(", ")}</p>
      </div>
      {startError && (
        <p className="flex items-center gap-2 text-sm text-destructive">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          {startError}
        </p>
      )}
      <Button
        size="lg"
        className="w-full"
        disabled={starting}
        onClick={() =>
          startGame({
            mode: "arcade",
            turnSeconds: timer,
            lives: 1,
            playerNames: ["You"],
            restrictions,
          })
        }
      >
        {starting ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <Swords aria-hidden />
        )}
        Accept challenge
      </Button>
    </div>
  );
}
