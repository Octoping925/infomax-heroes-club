import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma, mockTx } = vi.hoisted(() => {
  const mockTx = { gameTeamMemberTalent: { createMany: vi.fn(), deleteMany: vi.fn() } };
  return {
    mockTx,
    mockPrisma: {
      player: { findMany: vi.fn() },
      match: { findMany: vi.fn() },
      game: { findUnique: vi.fn() },
      $transaction: vi.fn(async (run: (tx: typeof mockTx) => Promise<void>) => run(mockTx)),
    },
  };
});

vi.mock("@/config/prisma", () => ({ prisma: mockPrisma }));

import { updateMatchTalentsFromJson } from "./update-talents-from-json";

function request(muradinTalents: Record<string, string>) {
  return {
    data: {
      "20260805": [
        {
          date: "20260805",
          idx: 1,
          team1: {
            players: [
              { name: "n1", talents: muradinTalents },
              { name: "n2", talents: { "10": "AnaHeroicAbilityNanaBoost" } },
            ],
          },
          team2: { players: [] },
        },
      ],
    },
  };
}

describe("updateMatchTalentsFromJson", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.player.findMany.mockResolvedValue([
      { id: "p1", nickname: "n1" },
      { id: "p2", nickname: "n2" },
    ]);
    mockPrisma.match.findMany.mockResolvedValue([{ id: "m1", games: [{ gameNumber: 1 }] }]);
    mockPrisma.game.findUnique.mockResolvedValue({
      id: "g1",
      teams: [
        {
          id: "t1",
          teamNumber: 1,
          members: [
            { id: "member1", playerId: "p1", hero: "Muradin" },
            { id: "member2", playerId: "p2", hero: "Ana" },
          ],
        },
      ],
    });
  });

  it("영웅과 하나도 맞지 않는 특성은 기존 기록을 건드리지 않고 사유를 남긴다", async () => {
    const result = await updateMatchTalentsFromJson(request({ "1": "MeiOWIceStorm", "4": "MeiOWColdFront" }));

    expect(result.playersUpdated).toBe(1);
    expect(result.skippedReasons).toEqual([expect.stringContaining("n1")]);
    expect(result.skippedReasons[0]).toContain("무라딘");
    expect(mockTx.gameTeamMemberTalent.deleteMany).toHaveBeenCalledWith({
      where: { gameTeamMemberId: { in: ["member2"] } },
    });
    expect(mockTx.gameTeamMemberTalent.createMany.mock.calls[0][0].data).toEqual([
      expect.objectContaining({ gameTeamMemberId: "member2", talentKey: "NanoBoost" }),
    ]);
  });

  it("일부 특성만 매칭되지 않으면 그대로 저장한다", async () => {
    const result = await updateMatchTalentsFromJson(
      request({ "1": "MuradinDwarfBlock", "4": "MuradinCompletelyUnknownTalent" }),
    );

    expect(result.playersUpdated).toBe(2);
    expect(result.skippedReasons).toEqual([]);
    expect(mockTx.gameTeamMemberTalent.createMany.mock.calls[0][0].data).toHaveLength(3);
  });

  it("빈 특성은 불일치로 보지 않고 기존 기록을 지운다", async () => {
    const result = await updateMatchTalentsFromJson(request({}));

    expect(result.playersUpdated).toBe(2);
    expect(result.skippedReasons).toEqual([]);
  });
});
