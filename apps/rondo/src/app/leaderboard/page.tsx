import type { Metadata } from "next";
import { LeaderboardViewLazy } from "@/components/leaderboard/leaderboard-view-lazy";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "Leaderboard | rondo.",
  description: "The Top 20 Arcade runs for every mix of settings.",
};

export default function LeaderboardPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8 sm:py-12">
        <div className="mb-8 text-center">
          <p className="font-heading text-sm tracking-widest text-primary uppercase">
            Arcade Mode
          </p>
          <h1 className="mt-1 font-heading text-4xl uppercase sm:text-5xl">
            Top 20
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The longest chains, compared with runs on the same settings.
          </p>
        </div>
        {process.env.NEXT_PUBLIC_CONVEX_URL ? (
          <LeaderboardViewLazy />
        ) : (
          <p className="text-center text-muted-foreground">
            The leaderboard isn’t set up yet.
          </p>
        )}
      </main>
    </>
  );
}
