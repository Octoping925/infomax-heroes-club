import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma, mockFetchPlayerMap } = vi.hoisted(() => ({
  mockPrisma: { match: { findMany: vi.fn() }, gameTeamMember: { groupBy: vi.fn() } },
  mockFetchPlayerMap: vi.fn(),
}));

vi.mock("@/config/prisma", () => ({ prisma: mockPrisma }));
vi.mock("@/app/api/stats/utils/player", () => ({ fetchPlayerMap: mockFetchPlayerMap }));

import { GET } from "./route";

describe("GET /api/stats/team-composer", () => {
  beforeEach(() => {
    mockPrisma.gameTeamMember.groupBy.mockResolvedValue([]);
    mockFetchPlayerMap.mockResolvedValue(
      new Map(["p1", "p2", "p3"].map((id) => [id, { id, name: id, nickname: id, withdrawnAt: null }])),
    );
  });

  it("무승부는 0.5승으로 세고, 기록이 없는 승률은 null로 내려준다", async () => {
    const teams = [
      { teamNumber: 1, members: [{ playerId: "p1" }] },
      { teamNumber: 2, members: [{ playerId: "p2" }] },
    ];
    mockPrisma.match.findMany.mockResolvedValue([
      { id: "m2", type: "LUNCH", winnerTeamNumber: null, teams },
      { id: "m1", type: "LUNCH", winnerTeamNumber: 1, teams },
    ]);

    const { players } = await (await GET(new Request("http://localhost/api/stats/team-composer"))).json();

    expect(players[0]).toMatchObject({ allTimeWinRate: 75, recentWinRate: 75, lunchWinRate: 75, dinnerWinRate: null });
    expect(players[1]).toMatchObject({ allTimeWinRate: 25 });
    expect(players[2]).toMatchObject({ allTimeWinRate: null, recentWinRate: null });
  });
});
