import { Button } from "@football/ui/components/button";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GameProvider } from "@/components/game/game-provider";
import { GameScreen } from "@/components/game/game-screen";
import { SiteHeader } from "@/components/site-header";
import { getChallenge } from "@/lib/challenge";
import { pluralLinks } from "@/lib/game/leaderboard";

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const challenge = await getChallenge((await params).code);
  if (!challenge) return { title: "Challenge | rondo." };
  const title = `Beat ${challenge.name}’s ${pluralLinks(challenge.score)} | rondo.`;
  const description = `Same start, same clock. Begin from ${challenge.seed.name} and build a longer chain.`;
  return {
    title,
    description,
    openGraph: { title, description, siteName: "rondo." },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: false },
  };
}

export default function ChallengePage({ params }: Props) {
  return (
    <>
      <SiteHeader />
      <div className="flex flex-1 flex-col">
        <Suspense>
          <ChallengeContent params={params} />
        </Suspense>
      </div>
    </>
  );
}

async function ChallengeContent({ params }: Props) {
  const challenge = await getChallenge((await params).code);
  if (!challenge) return <ChallengeMissing />;
  return (
    <GameProvider mode="arcade" challenge={challenge}>
      <GameScreen />
    </GameProvider>
  );
}

function ChallengeMissing() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="font-heading text-3xl uppercase">
        We can’t find that challenge
      </h1>
      <p className="text-muted-foreground">
        Check the link, or start a run of your own.
      </p>
      <Button size="lg" nativeButton={false} render={<Link href="/arcade" />}>
        Play Arcade
      </Button>
    </div>
  );
}
