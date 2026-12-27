import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getChallenge } from "@/lib/challenge";
import { timerLabel } from "@/lib/game/leaderboard";

export const alt = "A rondo. challenge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const anton = await readFile(join(process.cwd(), "assets/Anton-Regular.ttf"));

// Same fixed dark palette as the result image (lib/game/share-image.ts).
const VOLT = "#c8f135";

export default async function Image({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const challenge = await getChallenge((await params).code);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: "#0d1810",
        borderLeft: `14px solid ${VOLT}`,
        color: "#f0f5ec",
        fontFamily: "Anton",
      }}
    >
      <div style={{ display: "flex", fontSize: 56 }}>
        rondo<span style={{ color: VOLT }}>.</span>
      </div>
      {challenge ? (
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 60 }}>
            {`BEAT ${challenge.name.toUpperCase()}`}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              color: VOLT,
              fontSize: 240,
              lineHeight: 1.1,
            }}
          >
            {challenge.score}
            <span style={{ fontSize: 72, marginLeft: 24, marginBottom: 32 }}>
              {challenge.score === 1 ? "LINK" : "LINKS"}
            </span>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", fontSize: 96 }}>
          THE FOOTBALL CHAIN GAME
        </div>
      )}
      <div style={{ display: "flex", fontSize: 36, color: "#9bb0a0" }}>
        {challenge
          ? `Start from ${challenge.seed.name}, ${timerLabel(challenge.timer)} timer`
          : "Club, player, club, player"}
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Anton", data: anton, style: "normal", weight: 400 }],
    },
  );
}
