"use client";

import { Button } from "@football/ui/components/button";
import { Input } from "@football/ui/components/input";
import { Label } from "@football/ui/components/label";
import { type ConvexReactClient, useConvex } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { ListOrdered, Loader2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { RankedRun } from "@/components/game/game-provider";
import {
  cleanNickname,
  NICKNAME_MAX_LENGTH,
  ordinal,
  pluralLinks,
} from "@/lib/game/leaderboard";
import type { ChainLink } from "@/lib/game/types";
import { loadNickname, saveNickname } from "@/lib/storage";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { type BoardRow, BoardRows } from "./board-rows";
import { ChallengeButton } from "./challenge-button";

type Finished = FunctionReturnType<typeof api.verify.finishRun>;
type Outcome =
  | { status: "checking" }
  | { status: "unranked" }
  | (Finished & { runId: Id<"runs"> });

/** After an Arcade run: has the server score it, then offers what it earned. */
export function RunResult({
  run,
  chain,
}: {
  run: RankedRun;
  chain: ChainLink[];
}) {
  // Present whenever `run` is: the provider only opens runs with a client.
  const convex = useConvex() as ConvexReactClient;
  const [outcome, setOutcome] = useState<Outcome>({ status: "checking" });

  const check = useCallback(async (): Promise<Outcome> => {
    const runId = await run.id;
    if (!runId) return { status: "unranked" };
    try {
      const finished = await convex.action(api.verify.finishRun, {
        runId,
        deviceId: run.deviceId,
        chain: chain.map(({ kind, id, name }) => ({ kind, id, name })),
      });
      return { ...finished, runId };
    } catch {
      return { status: "unavailable", runId };
    }
  }, [convex, run, chain]);

  useEffect(() => {
    let stale = false;
    check().then((next) => {
      if (!stale) setOutcome(next);
    });
    return () => {
      stale = true;
    };
  }, [check]);

  // Without a registered run there's nothing to rank and nothing to retry.
  if (outcome.status === "unranked") return null;

  return (
    <section
      aria-live="polite"
      className="flex w-full max-w-md flex-col items-center gap-4 rounded-xl border bg-card p-5 shadow-sm"
    >
      {outcome.status === "checking" && (
        <p className="flex items-center gap-2 py-4 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Checking your chain for the leaderboard…
        </p>
      )}
      {outcome.status === "rejected" && (
        <p className="text-sm text-muted-foreground">
          We couldn’t confirm every link in this chain, so it isn’t on the
          leaderboard.
        </p>
      )}
      {outcome.status === "unavailable" && (
        <>
          <p className="text-sm text-muted-foreground">
            We couldn’t check this run for the leaderboard just now.
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setOutcome({ status: "checking" });
              void check().then(setOutcome);
            }}
          >
            Try again
          </Button>
        </>
      )}
      {outcome.status === "verified" && (
        <Verified
          convex={convex}
          runId={outcome.runId}
          deviceId={run.deviceId}
          standing={outcome.standing}
        />
      )}
    </section>
  );
}

function Verified({
  convex,
  runId,
  deviceId,
  standing,
}: {
  convex: ConvexReactClient;
  runId: Id<"runs">;
  deviceId: string;
  standing: Extract<Finished, { status: "verified" }>["standing"];
}) {
  const { score, rank, scoreToEnter, previousBest } = standing;
  const [name, setName] = useState(loadNickname);
  const [rows, setRows] = useState<BoardRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const beatsOwnBest = previousBest === null || score > previousBest;
  const canClaim = rank !== null && beatsOwnBest && rows === null;

  async function handleClaim(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = cleanNickname(name);
    if (!cleaned) {
      setError("Enter a name for the leaderboard.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const board = await convex.mutation(api.leaderboard.claim, {
        runId,
        deviceId,
        name: cleaned,
      });
      saveNickname(cleaned);
      setName(cleaned);
      setRows(board);
    } catch (e) {
      setError(
        e instanceof ConvexError
          ? `${e.data}.`
          : "Couldn’t save your place. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (canClaim) {
    return (
      <>
        <h2 className="font-heading text-3xl uppercase">
          You’re {ordinal(rank)}
        </h2>
        <form
          onSubmit={handleClaim}
          className="flex w-full flex-col gap-4 text-left"
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="nickname">Name for the leaderboard</Label>
            <Input
              id="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={NICKNAME_MAX_LENGTH}
              placeholder={`Up to ${NICKNAME_MAX_LENGTH} characters`}
              autoComplete="nickname"
              aria-invalid={error !== null}
              aria-describedby={error ? "nickname-error" : undefined}
            />
          </div>
          {error && (
            <p id="nickname-error" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={saving}>
            {saving ? "Saving…" : `Claim ${ordinal(rank)} place`}
          </Button>
        </form>
      </>
    );
  }

  const place = rows?.findIndex((row) => row.isYou) ?? -1;

  return (
    <>
      {rows ? (
        <>
          <h2 className="font-heading text-3xl uppercase">
            {place === -1 ? "Saved" : `${name}, ${ordinal(place + 1)} place`}
          </h2>
          <BoardRows
            rows={rows}
            from={Math.max(0, place - 2)}
            to={Math.max(0, place) + 3}
          />
        </>
      ) : beatsOwnBest ? (
        <div>
          <h2 className="font-heading text-3xl uppercase">
            {pluralLinks((scoreToEnter ?? score) - score)} off the Top 20
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            A run of {scoreToEnter} gets you on this board.
          </p>
        </div>
      ) : (
        <div>
          <h2 className="font-heading text-3xl uppercase">
            Your best is still {previousBest}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            The leaderboard keeps your highest run on these settings.
          </p>
        </div>
      )}
      <ChallengeButton
        convex={convex}
        runId={runId}
        deviceId={deviceId}
        name={name}
        score={score}
      />
      <Button
        variant="ghost"
        nativeButton={false}
        render={<Link href="/leaderboard" />}
      >
        <ListOrdered aria-hidden />
        See the leaderboard
      </Button>
    </>
  );
}
