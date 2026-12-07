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

describe("GET /api/players", () => {
  beforeEach(() => {
    mockPrisma.player.findMany.mockReset();
  });

  it("탈퇴하지 않은 플레이어만 이름순으로 반환한다", async () => {
    mockPrisma.player.findMany.mockResolvedValue([{ id: "p1", name: "김철수", nickname: "철수" }]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mockPrisma.player.findMany).toHaveBeenCalledWith({
      where: { withdrawnAt: null },
      select: {
        id: true,
        name: true,
        nickname: true,
      },
      orderBy: {
        name: "asc",
      },
    });
    expect(body).toEqual([{ id: "p1", name: "김철수", nickname: "철수" }]);
  });
});
