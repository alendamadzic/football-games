"use client";

import { Button } from "@football/ui/components/button";
import type { ConvexReactClient } from "convex/react";
import { Copy, Swords } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { pluralLinks } from "@/lib/game/leaderboard";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Challenge link copied");
  } catch {
    toast.error("Couldn’t copy. Select the link and copy it instead.");
  }
}

/** Creates a link that starts someone else on the same run, then shares it. */
export function ChallengeButton({
  convex,
  runId,
  deviceId,
  name,
  score,
}: {
  convex: ConvexReactClient;
  runId: Id<"runs">;
  deviceId: string;
  name: string;
  score: number;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  async function handleShare() {
    let link = url;
    if (!link) {
      setCreating(true);
      try {
        const code = await convex.mutation(api.leaderboard.createChallenge, {
          runId,
          deviceId,
          name,
        });
        link = `${window.location.origin}/c/${code}`;
        setUrl(link);
      } catch {
        toast.error("Couldn’t create the challenge. Please try again.");
        return;
      } finally {
        setCreating(false);
      }
    }

    if (!navigator.share) {
      await copyLink(link);
      return;
    }
    try {
      await navigator.share({
        text: `I made ${pluralLinks(score)} on rondo. Same start, same clock. Beat that.`,
        url: link,
      });
    } catch {
      // Cancelled or blocked: the link stays on screen to copy.
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <Button size="lg" onClick={handleShare} disabled={creating}>
        <Swords aria-hidden />
        {creating ? "Creating link…" : "Challenge a friend"}
      </Button>
      {url && (
        <div className="flex items-center gap-2 border bg-background py-1 pr-1 pl-3">
          <span className="min-w-0 flex-1 truncate text-left font-mono text-sm select-all">
            {url.replace(/^https?:\/\//, "")}
          </span>
          <Button size="sm" variant="ghost" onClick={() => copyLink(url)}>
            <Copy aria-hidden />
            Copy
          </Button>
        </div>
      )}
    </div>
  );
}
