import { cn } from "@football/ui/lib/utils";
import type { FunctionReturnType } from "convex/server";
import { ordinal } from "@/lib/game/leaderboard";
import type { api } from "../../../convex/_generated/api";

export type BoardRow = FunctionReturnType<typeof api.leaderboard.top>[number];

// Second, first, third: laid out as a podium, read out in rank order.
const STEPS = [
  { order: "order-2", block: "h-40 bg-volt sm:h-48", score: "text-6xl" },
  { order: "order-1", block: "h-30 bg-silver sm:h-36", score: "text-4xl" },
  { order: "order-3", block: "h-24 bg-bronze sm:h-28", score: "text-4xl" },
] as const;

export function Podium({ rows }: { rows: BoardRow[] }) {
  return (
    <ol className="grid grid-cols-[1fr_1.2fr_1fr] items-end gap-2 text-center">
      {STEPS.map((step, i) => {
        const row = rows[i];
        return (
          <li
            key={step.order}
            className={cn("flex min-w-0 flex-col gap-1.5", step.order)}
          >
            <span className="truncate text-sm font-semibold sm:text-base">
              {row?.name ?? "Open"}
              {row?.isYou && (
                <span className="text-muted-foreground"> (you)</span>
              )}
            </span>
            <div
              className={cn(
                "flex flex-col items-center gap-1 pt-3 text-[oklch(0.19_0.05_152)]",
                step.block,
                !row && "opacity-35",
              )}
            >
              <span
                className={cn("font-heading leading-none tabular", step.score)}
              >
                {row?.score ?? "–"}
              </span>
              <span className="text-sm font-semibold">{ordinal(i + 1)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Plain rows for a slice of the board; `from` is the first row's index. */
export function BoardRows({
  rows,
  from,
  to,
}: {
  rows: BoardRow[];
  from: number;
  to?: number;
}) {
  const shown = rows.slice(from, to);
  if (shown.length === 0) return null;
  return (
    <ol start={from + 1} className="w-full border-b text-left">
      {shown.map((row, i) => (
        <li
          key={row.id}
          className={cn(
            "grid min-h-11 grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3 border-t px-3",
            row.isYou && "bg-accent font-semibold text-accent-foreground",
          )}
        >
          <span
            className={cn(
              "font-mono text-sm tabular",
              !row.isYou && "text-muted-foreground",
            )}
          >
            {from + i + 1}
          </span>
          <span className="truncate">
            {row.name}
            {row.isYou && <span className="font-normal"> (you)</span>}
          </span>
          <span className="font-mono font-semibold tabular">{row.score}</span>
        </li>
      ))}
    </ol>
  );
}
