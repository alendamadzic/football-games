import { cn } from "@football/ui/lib/utils";
import type { CSSProperties, ReactNode } from "react";

const CREATOR = {
  handle: "@alendamadzic",
  url: "https://www.alen.world",
};

// Every app loads Anton as --font-display, but not all of them expose it as a
// `font-display` utility, so read the variable directly.
const DISPLAY_FONT = "font-(family-name:--font-display)";

/**
 * Every game in the family. To add one, add an entry here. `theme` re-points
 * the shared tokens at that game's own palette (mirroring its globals.css), so
 * each tile looks like the game it opens rather than the one it sits in.
 */
const GAMES = [
  {
    id: "checkout",
    url: "https://checkout.alen.world",
    blurb: "Football's 501. Count down to exactly zero.",
    wordmark: DISPLAY_FONT,
    art: <CheckoutArt />,
    theme: {
      "--background": "oklch(0.2 0.024 165)",
      "--foreground": "oklch(0.94 0.014 95)",
      "--card": "oklch(0.245 0.026 164)",
      "--muted-foreground": "oklch(0.72 0.02 140)",
      "--primary": "oklch(0.79 0.115 85)",
      "--border": "oklch(0.94 0.014 95 / 16%)",
    },
  },
  {
    id: "rondo",
    url: "https://rondo.alen.world",
    blurb: "Club, player, club, player. Keep the chain alive.",
    wordmark: DISPLAY_FONT,
    art: <RondoArt />,
    theme: {
      "--background": "oklch(0.165 0.022 162)",
      "--foreground": "oklch(0.965 0.012 122)",
      "--card": "oklch(0.205 0.026 162)",
      "--muted-foreground": "oklch(0.74 0.026 130)",
      "--primary": "oklch(0.87 0.215 131)",
      "--border": "oklch(1 0 0 / 14%)",
    },
  },
  {
    id: "xi",
    url: "https://xi.alen.world",
    blurb: "A famous match every day. Name both line-ups.",
    wordmark: "font-sans font-extrabold tracking-tight",
    art: <XiArt />,
    theme: {
      "--background": "oklch(0.87 0.022 75)",
      "--foreground": "oklch(0.24 0.028 60)",
      "--card": "oklch(0.955 0.02 88)",
      "--muted-foreground": "oklch(0.42 0.04 60)",
      "--primary": "oklch(0.5 0.134 242.749)",
      "--border": "oklch(0.24 0.028 60 / 25%)",
    },
  },
] as const satisfies readonly {
  id: string;
  url: string;
  blurb: string;
  wordmark: string;
  art: ReactNode;
  theme: Record<`--${string}`, string>;
}[];

export type GameId = (typeof GAMES)[number]["id"];

/** Credit line plus a painted tile for each game other than `current`. */
export function MoreGames({
  current,
  className,
}: {
  current: GameId;
  className?: string;
}) {
  return (
    <section
      aria-label="More games"
      className={cn("flex w-full flex-col gap-2 text-left", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-medium">
        <h2>More games</h2>
        <p>
          Built by{" "}
          <a
            href={CREATOR.url}
            className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {CREATOR.handle}
          </a>
        </p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2">
        {GAMES.filter((game) => game.id !== current).map((game) => (
          <li key={game.id} className="flex">
            <a
              href={game.url}
              style={game.theme as CSSProperties}
              className="flex min-h-28 flex-1 items-center justify-between gap-4 rounded-xl border border-border bg-background p-4 text-foreground transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
            >
              <span className="flex min-w-0 flex-col gap-1.5">
                <span className={cn("text-4xl leading-none", game.wordmark)}>
                  {game.id}
                  <span className="text-primary">.</span>
                </span>
                <span className="text-pretty text-sm text-muted-foreground">
                  {game.blurb}
                </span>
              </span>
              {game.art}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

const ART_CLASS = "h-20 w-28 shrink-0";

/** A chalked-off 501. */
function CheckoutArt() {
  return (
    <svg viewBox="0 0 112 80" className={ART_CLASS} aria-hidden="true">
      <text
        x="110"
        y="66"
        textAnchor="end"
        className={cn("fill-primary text-[62px]", DISPLAY_FONT)}
      >
        501
      </text>
      <path
        d="M4 44 110 34"
        className="stroke-foreground"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Club, player, club, player. */
function RondoArt() {
  return (
    <svg viewBox="0 0 112 80" className={ART_CLASS} aria-hidden="true">
      <path
        d="M14 56 42 26 70 54 98 24"
        fill="none"
        className="stroke-muted-foreground"
        strokeWidth="4"
      />
      <g className="fill-primary">
        <rect x="3" y="45" width="22" height="22" rx="4" />
        <rect x="59" y="43" width="22" height="22" rx="4" />
      </g>
      <g className="fill-foreground">
        <circle cx="42" cy="26" r="12" />
        <circle cx="98" cy="24" r="12" />
      </g>
    </svg>
  );
}

/** x, y, and whether that player's sticker has been collected. */
const LINE_UP = [
  [56, 70, false],
  [14, 50, true],
  [42, 53, false],
  [70, 53, false],
  [98, 50, false],
  [28, 31, true],
  [56, 34, false],
  [84, 31, false],
  [20, 11, false],
  [56, 9, true],
  [92, 11, false],
] as const;

/** A 4-3-3, partly filled in. */
function XiArt() {
  return (
    <svg viewBox="0 0 112 80" className={ART_CLASS} aria-hidden="true">
      {LINE_UP.map(([cx, cy, collected]) => (
        <circle
          key={`${cx}-${cy}`}
          cx={cx}
          cy={cy}
          r="7.5"
          strokeWidth="2"
          className={cn(
            "stroke-foreground",
            collected ? "fill-primary" : "fill-card",
          )}
        />
      ))}
    </svg>
  );
}
