import { connection } from "next/server";
import { Suspense } from "react";
import { AlbumGame } from "@/components/designs/AlbumGame";
import { SetupNotice } from "@/components/xi/SetupNotice";
import { todayUTC } from "@/lib/format";
import { getMatchForDay } from "@/lib/match";

export default function HomePage() {
  return (
    <Suspense>
      <TodaysGame />
    </Suspense>
  );
}

async function TodaysGame() {
  // Read the date per request. In a prerendered page it would be the build date.
  await connection();
  const match = await getMatchForDay(todayUTC());
  if (!match) return <SetupNotice />;
  return <AlbumGame match={match} />;
}
