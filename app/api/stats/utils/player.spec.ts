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

import { fetchPlayerMap } from "./player";

describe("fetchPlayerMap", () => {
  beforeEach(() => {
    mockPrisma.player.findMany.mockReset();
  });

  it("기본값으로 전체 플레이어 목록을 id 기반 Map으로 반환한다", async () => {
    const withdrawnAt = new Date("2026-05-01T00:00:00.000Z");
    mockPrisma.player.findMany.mockResolvedValue([
      { id: "p1", name: "홍길동", nickname: "길동", withdrawnAt: null },
      { id: "p2", name: "김철수", nickname: "철수", withdrawnAt },
    ]);

    const result = await fetchPlayerMap();

    expect(mockPrisma.player.findMany).toHaveBeenCalledWith({
      where: undefined,
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
    });
    expect(result.get("p1")).toEqual({ id: "p1", name: "홍길동", nickname: "길동", withdrawnAt: null });
    expect(result.get("p2")).toEqual({ id: "p2", name: "김철수", nickname: "철수", withdrawnAt });
    expect(result.size).toBe(2);
  });

  it("includeWithdrawn이 false면 활동 중인 플레이어만 조회한다", async () => {
    mockPrisma.player.findMany.mockResolvedValue([{ id: "p1", name: "홍길동", nickname: "길동", withdrawnAt: null }]);

    const result = await fetchPlayerMap({ includeWithdrawn: false });

    expect(mockPrisma.player.findMany).toHaveBeenCalledWith({
      where: { withdrawnAt: null },
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
    });
    expect(result.size).toBe(1);
  });
});
