import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { loadMatchResultSummary } from "./match-result-summary";

describe("loadMatchResultSummary", () => {
  it("진영이 바뀐 판의 승자를 원래 팀 번호로 바꾼다", async () => {
    const game = (gameNumber: number, winnerTeamNumber: number | null, sources: readonly [string, string]) => ({
      gameNumber,
      map: "SkyTemple",
      gameLength: 600,
      winnerTeamNumber,
      teams: sources.map((sourceMatchTeamId, index) => ({ teamNumber: index + 1, sourceMatchTeamId, members: [] })),
    });
    const findUnique = vi.fn().mockResolvedValue({
      type: "LUNCH",
      playedAt: new Date("2026-12-16T03:00:00.000Z"),
      winnerTeamNumber: 1,
      teams: [
        { id: "mt1", teamNumber: 1, leader: { nickname: "a" }, members: [] },
        { id: "mt2", teamNumber: 2, leader: { nickname: "b" }, members: [] },
      ],
      games: [game(1, 1, ["mt1", "mt2"]), game(2, 2, ["mt2", "mt1"]), game(3, null, ["mt2", "mt1"])],
    });

    const summary = await loadMatchResultSummary({ match: { findUnique } } as unknown as PrismaClient, "m1");

    expect(summary?.games.map((it) => it.winnerTeamNumber)).toEqual([1, 1, null]);
  });
});
