import { describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({ mockPrisma: { match: { findMany: vi.fn() } } }));

vi.mock("@/config/prisma", () => ({ prisma: mockPrisma }));

import { GET } from "./route";

describe("GET /api/stats/players/compare", () => {
  it("실제 0% 승률을 기록 없음(50%)으로 바꾸지 않는다", async () => {
    mockPrisma.match.findMany.mockResolvedValue([
      {
        winnerTeamNumber: 2,
        teams: [
          { teamNumber: 1, members: [{ playerId: "a" }, { playerId: "b" }] },
          { teamNumber: 2, members: [{ playerId: "c" }] },
        ],
        games: [],
      },
    ]);

    const response = await GET(new Request("http://localhost/api/stats/players/compare?a=a&b=b"));

    expect((await response.json()).sameTeam).toMatchObject({ winRate: 0, expectedWinRate: 0, synergyLift: 0 });
  });
});
