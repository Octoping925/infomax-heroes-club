import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    player: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/config/prisma", () => ({
  prisma: mockPrisma,
}));

import { PATCH } from "./route";

function createContext(playerId: string): { params: Promise<{ playerId: string }> } {
  return { params: Promise.resolve({ playerId }) };
}

function createJsonRequest(body: unknown): NextRequest {
  return {
    json: vi.fn().mockResolvedValue(body),
  } as unknown as NextRequest;
}

describe("PATCH /api/admin/players/[playerId]", () => {
  beforeEach(() => {
    mockPrisma.player.findUnique.mockReset();
    mockPrisma.player.update.mockReset();
  });

  it("YYYY-MM-DD 탈퇴일로 플레이어를 탈퇴 처리한다", async () => {
    const savedDate = new Date("2026-05-31T15:00:00.000Z"); // 2026-06-01 KST
    mockPrisma.player.findUnique.mockResolvedValue({ id: "p1" });
    mockPrisma.player.update.mockResolvedValue({
      id: "p1",
      name: "홍길동",
      nickname: "길동",
      withdrawnAt: savedDate,
    });

    const response = await PATCH(createJsonRequest({ withdrawnAt: "2026-06-01" }), createContext("p1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mockPrisma.player.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { withdrawnAt: savedDate },
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
    });
    expect(body).toEqual({
      id: "p1",
      name: "홍길동",
      nickname: "길동",
      withdrawnAt: savedDate.toISOString(),
    });
  });

  it("withdrawnAt을 null로 보내면 탈퇴 체크를 해제한다", async () => {
    mockPrisma.player.findUnique.mockResolvedValue({ id: "p1" });
    mockPrisma.player.update.mockResolvedValue({
      id: "p1",
      name: "홍길동",
      nickname: "길동",
      withdrawnAt: null,
    });

    const response = await PATCH(createJsonRequest({ withdrawnAt: null }), createContext("p1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.withdrawnAt).toBeNull();
  });

  it("withdrawnAt 필드가 없거나 형식이 잘못되면 400을 반환한다", async () => {
    const missingField = await PATCH(createJsonRequest({}), createContext("p1"));
    expect(missingField.status).toBe(400);

    const invalidDate = await PATCH(createJsonRequest({ withdrawnAt: "2026-02-31" }), createContext("p1"));
    expect(invalidDate.status).toBe(400);
  });

  it("플레이어가 존재하지 않으면 404를 반환한다", async () => {
    mockPrisma.player.findUnique.mockResolvedValue(null);

    const response = await PATCH(createJsonRequest({ withdrawnAt: "2026-06-01" }), createContext("missing"));
    expect(response.status).toBe(404);
  });
});
