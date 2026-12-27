"use client";

import { Button } from "@football/ui/components/button";
import { SiteHeader } from "@/components/site-header";

export default function LeaderboardError() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
        <h1 className="font-heading text-3xl uppercase">
          The leaderboard isn’t loading
        </h1>
        <p className="text-muted-foreground">
          Your scores are safe. Give it a moment and try again.
        </p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </main>
    </>
  );
}
