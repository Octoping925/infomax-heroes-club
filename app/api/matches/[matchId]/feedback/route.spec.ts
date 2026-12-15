import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    game: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/config/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET, PUT } from "./route";

function createContext(matchId: string): { params: Promise<{ matchId: string }> } {
  return { params: Promise.resolve({ matchId }) };
}

function createJsonRequest(body: unknown): NextRequest {
  return {
    json: vi.fn().mockResolvedValue(body),
  } as unknown as NextRequest;
}

describe("/api/matches/[matchId]/feedback route", () => {
  beforeEach(() => {
    mockPrisma.game.findMany.mockReset();
    mockPrisma.game.findUnique.mockReset();
    mockPrisma.game.update.mockReset();
    mockPrisma.game.update.mockResolvedValue({});
  });

  it("GET은 피드백 있는 판만 gameId→본문 맵으로 반환한다", async () => {
    mockPrisma.game.findMany.mockResolvedValue([{ id: "g1", feedback: "# a" }]);

    const response = await GET(createJsonRequest(null), createContext("m1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ feedbacks: { g1: "# a" } });
    expect(mockPrisma.game.findMany).toHaveBeenCalledWith({
      where: { matchId: "m1", feedback: { not: null } },
      select: { id: true, feedback: true },
    });
  });

  it("PUT은 gameId가 없으면 400", async () => {
    const response = await PUT(createJsonRequest({ feedback: "a" }), createContext("m1"));

    expect(response.status).toBe(400);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT은 50000자 초과 시 400", async () => {
    const response = await PUT(
      createJsonRequest({ gameId: "g1", feedback: "a".repeat(50_001) }),
      createContext("m1"),
    );

    expect(response.status).toBe(400);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT은 다른 내전의 판이면 404", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "other" });

    const response = await PUT(createJsonRequest({ gameId: "g1", feedback: "a" }), createContext("m1"));

    expect(response.status).toBe(404);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT은 공백뿐인 본문을 null로 저장한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    const response = await PUT(createJsonRequest({ gameId: "g1", feedback: "  \n " }), createContext("m1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, gameId: "g1", feedback: null });
    expect(mockPrisma.game.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { feedback: null } });
  });

  it("PUT은 본문을 trim 없이 저장한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    await PUT(createJsonRequest({ gameId: "g1", feedback: "    code\n" }), createContext("m1"));

    expect(mockPrisma.game.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { feedback: "    code\n" } });
  });
});
