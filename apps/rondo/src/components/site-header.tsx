import { Button } from "@football/ui/components/button";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Wordmark } from "@/components/wordmark";

/** Slim top bar with the wordmark (links home) and the theme toggle. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-background/80 px-4 py-3 backdrop-blur-md sm:px-6">
      <Link href="/" aria-label="rondo. home" className="outline-none">
        <Wordmark size="sm" />
      </Link>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          nativeButton={false}
          render={<Link href="/leaderboard" aria-label="Leaderboard" />}
        >
          <Trophy aria-hidden />
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
