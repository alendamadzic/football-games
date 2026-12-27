"use client";

import dynamic from "next/dynamic";

// Browser-only for the same reason as online-landing-lazy: the Convex client
// (and the saved filters) don't exist during prerendering.
export const LeaderboardViewLazy = dynamic(
  () => import("./leaderboard-view").then((m) => m.LeaderboardView),
  { ssr: false },
);
