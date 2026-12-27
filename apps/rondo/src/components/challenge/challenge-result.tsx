import type { Challenge } from "@/components/game/game-provider";

/** The head-to-head shown after playing someone's challenge. */
export function ChallengeResult({
  challenge,
  score,
}: {
  challenge: Challenge;
  score: number;
}) {
  const { name, score: target } = challenge;
  const headline =
    score > target
      ? `You beat ${name}`
      : score === target
        ? `Level with ${name}`
        : `${name} still leads`;

  return (
    <section className="flex w-full max-w-md flex-col gap-4">
      <h2 className="font-heading text-3xl break-words uppercase">
        {headline}
      </h2>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <Side label="You" score={score} ahead={score >= target} />
        <span className="text-muted-foreground">v</span>
        <Side label={name} score={target} ahead={target >= score} />
      </div>
    </section>
  );
}

function Side({
  label,
  score,
  ahead,
}: {
  label: string;
  score: number;
  ahead: boolean;
}) {
  return (
    <div className="min-w-0">
      <p
        className={`font-heading text-5xl leading-none tabular ${ahead ? "text-primary" : "text-muted-foreground"}`}
      >
        {score}
      </p>
      <p className="mt-1 truncate font-semibold">{label}</p>
    </div>
  );
}
