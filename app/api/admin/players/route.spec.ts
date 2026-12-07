import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    player: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock("@/config/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET } from "./route";

describe("GET /api/admin/players", () => {
  beforeEach(() => {
    mockPrisma.player.findMany.mockReset();
  });

  it("활동 멤버를 먼저, 탈퇴 멤버를 뒤에 정렬해 반환한다", async () => {
    mockPrisma.player.findMany.mockResolvedValue([
      {
        id: "p1",
        name: "강감찬",
        nickname: "감찬",
        withdrawnAt: new Date("2026-04-01T00:00:00.000Z"),
        _count: { matchTeamMembers: 12 },
      },
      {
        id: "p2",
        name: "홍길동",
        nickname: "길동",
        withdrawnAt: null,
        _count: { matchTeamMembers: 20 },
      },
    ]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(body).toEqual([
      {
        id: "p2",
        name: "홍길동",
        nickname: "길동",
        withdrawnAt: null,
        matchCount: 20,
      },
      {
        id: "p1",
        name: "강감찬",
        nickname: "감찬",
        withdrawnAt: "2026-04-01T00:00:00.000Z",
        matchCount: 12,
      },
    ]);
  });
});
