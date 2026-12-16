import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    game: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    match: {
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
    mockPrisma.game.findUnique.mockReset();
    mockPrisma.game.update.mockReset();
    mockPrisma.game.update.mockResolvedValue({});
    mockPrisma.match.findUnique.mockReset();
    mockPrisma.match.update.mockReset();
    mockPrisma.match.update.mockResolvedValue({});
    vi.mocked(revalidatePath).mockClear();
  });

  it("PUT 저장 후 그 내전의 피드백 페이지 캐시를 무효화한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    await PUT(createJsonRequest({ target: "draft", gameId: "g1", text: "밴픽" }), createContext("m1"));

    expect(revalidatePath).toHaveBeenCalledWith("/match-history/m1/feedback");
    // 전적 카드의 "피드백 보기" 버튼 여부도 바뀔 수 있다.
    expect(revalidatePath).toHaveBeenCalledWith("/match-history");
  });

  it("PUT summary 저장 후에도 피드백 페이지 캐시를 무효화한다", async () => {
    mockPrisma.match.findUnique.mockResolvedValue({ id: "m1" });

    await PUT(createJsonRequest({ target: "summary", text: "총평" }), createContext("m1"));

    expect(revalidatePath).toHaveBeenCalledWith("/match-history/m1/feedback");
  });

  it("PUT 검증 실패 시에는 무효화하지 않는다", async () => {
    await PUT(createJsonRequest({ target: "etc", text: "a" }), createContext("m1"));

    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("GET은 총평과 판별 피드백 묶음을 반환한다", async () => {
    mockPrisma.match.findUnique.mockResolvedValue({
      summary: "# 총평",
      games: [{ id: "g1", feedback: "# a", draftFeedback: "밴픽" }],
    });

    const response = await GET(createJsonRequest(null), createContext("m1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ summary: "# 총평", games: { g1: { feedback: "# a", draftFeedback: "밴픽" } } });
  });

  it("GET은 내전이 없으면 404", async () => {
    mockPrisma.match.findUnique.mockResolvedValue(null);

    const response = await GET(createJsonRequest(null), createContext("m1"));

    expect(response.status).toBe(404);
  });

  it("PUT은 target이 셋 중 하나가 아니면 400", async () => {
    const response = await PUT(createJsonRequest({ target: "etc", gameId: "g1", text: "a" }), createContext("m1"));

    expect(response.status).toBe(400);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
    expect(mockPrisma.match.update).not.toHaveBeenCalled();
  });

  it("PUT game은 gameId가 없으면 400", async () => {
    const response = await PUT(createJsonRequest({ target: "game", text: "a" }), createContext("m1"));

    expect(response.status).toBe(400);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT은 50000자 초과 시 400", async () => {
    const response = await PUT(
      createJsonRequest({ target: "game", gameId: "g1", text: "a".repeat(50_001) }),
      createContext("m1"),
    );

    expect(response.status).toBe(400);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT draft는 다른 내전의 판이면 404", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "other" });

    const response = await PUT(createJsonRequest({ target: "draft", gameId: "g1", text: "a" }), createContext("m1"));

    expect(response.status).toBe(404);
    expect(mockPrisma.game.update).not.toHaveBeenCalled();
  });

  it("PUT draft는 game.draftFeedback을 갱신한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    const response = await PUT(createJsonRequest({ target: "draft", gameId: "g1", text: "밴픽" }), createContext("m1"));
    const body = await response.json();

    expect(body).toEqual({ success: true, target: "draft", gameId: "g1", text: "밴픽" });
    expect(mockPrisma.game.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { draftFeedback: "밴픽" } });
  });

  it("PUT summary는 gameId 없이 match.summary를 갱신한다", async () => {
    mockPrisma.match.findUnique.mockResolvedValue({ id: "m1" });

    const response = await PUT(createJsonRequest({ target: "summary", text: "# 총평" }), createContext("m1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, target: "summary", gameId: null, text: "# 총평" });
    expect(mockPrisma.match.update).toHaveBeenCalledWith({ where: { id: "m1" }, data: { summary: "# 총평" } });
  });

  it("PUT summary는 내전이 없으면 404", async () => {
    mockPrisma.match.findUnique.mockResolvedValue(null);

    const response = await PUT(createJsonRequest({ target: "summary", text: "a" }), createContext("m1"));

    expect(response.status).toBe(404);
    expect(mockPrisma.match.update).not.toHaveBeenCalled();
  });

  it("PUT은 공백뿐인 본문을 null로 저장한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    const response = await PUT(createJsonRequest({ target: "game", gameId: "g1", text: "  \n " }), createContext("m1"));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ success: true, target: "game", gameId: "g1", text: null });
    expect(mockPrisma.game.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { feedback: null } });
  });

  it("PUT은 본문을 trim 없이 저장한다", async () => {
    mockPrisma.game.findUnique.mockResolvedValue({ matchId: "m1" });

    await PUT(createJsonRequest({ target: "game", gameId: "g1", text: "    code\n" }), createContext("m1"));

    expect(mockPrisma.game.update).toHaveBeenCalledWith({ where: { id: "g1" }, data: { feedback: "    code\n" } });
  });
});
