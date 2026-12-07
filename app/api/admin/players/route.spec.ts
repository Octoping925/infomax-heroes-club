import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    player: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("@/config/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET, POST } from "./route";

function played(iso: string) {
  return { matchTeam: { match: { playedAt: new Date(iso) } } };
}

function createJsonRequest(body: unknown): NextRequest {
  return {
    json: vi.fn().mockResolvedValue(body),
  } as unknown as NextRequest;
}

describe("/api/admin/players", () => {
  beforeEach(() => {
    mockPrisma.player.findMany.mockReset();
    mockPrisma.player.findUnique.mockReset();
    mockPrisma.player.create.mockReset();
  });

  describe("GET", () => {
    it("활동 멤버를 먼저, 탈퇴 멤버를 뒤에 정렬해 반환한다", async () => {
      mockPrisma.player.findMany.mockResolvedValue([
        {
          id: "p1",
          name: "강감찬",
          nickname: "감찬",
          withdrawnAt: new Date("2026-04-01T00:00:00.000Z"),
          matchTeamMembers: [played("2026-03-01T03:00:00.000Z")],
        },
        {
          id: "p2",
          name: "홍길동",
          nickname: "길동",
          withdrawnAt: null,
          matchTeamMembers: [played("2020-01-01T03:00:00.000Z"), played(new Date().toISOString())],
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
          matchCount: 2,
          lastPlayedAt: expect.any(String),
          recentMatchCount: 1,
          daysSinceLastPlayed: 0,
        },
        {
          id: "p1",
          name: "강감찬",
          nickname: "감찬",
          withdrawnAt: "2026-04-01T00:00:00.000Z",
          matchCount: 1,
          lastPlayedAt: "2026-03-01T03:00:00.000Z",
          recentMatchCount: 0,
          daysSinceLastPlayed: expect.any(Number),
        },
      ]);
    });
  });

  describe("POST", () => {
    it("공백을 정리한 이름과 닉네임으로 새 멤버를 생성한다", async () => {
      mockPrisma.player.findUnique.mockResolvedValue(null);
      mockPrisma.player.create.mockResolvedValue({
        id: "p3",
        name: "이순신",
        nickname: "순신",
        withdrawnAt: null,
      });

      const response = await POST(createJsonRequest({ name: "  이순신 ", nickname: " 순신  " }));
      const body = await response.json();

      expect(response.status).toBe(201);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(mockPrisma.player.create).toHaveBeenCalledWith({
        data: { name: "이순신", nickname: "순신" },
        select: {
          id: true,
          name: true,
          nickname: true,
          withdrawnAt: true,
        },
      });
      expect(body).toEqual({
        id: "p3",
        name: "이순신",
        nickname: "순신",
        withdrawnAt: null,
        matchCount: 0,
        lastPlayedAt: null,
        recentMatchCount: 0,
        daysSinceLastPlayed: null,
      });
    });

    it("이름이나 닉네임이 비어 있으면 400을 반환한다", async () => {
      const missingName = await POST(createJsonRequest({ name: "   ", nickname: "순신" }));
      expect(missingName.status).toBe(400);

      const missingNickname = await POST(createJsonRequest({ name: "이순신", nickname: "" }));
      expect(missingNickname.status).toBe(400);
    });

    it("이미 등록된 닉네임이면 409를 반환한다", async () => {
      mockPrisma.player.findUnique.mockResolvedValue({ id: "p1" });

      const response = await POST(createJsonRequest({ name: "이순신", nickname: "길동" }));
      const body = await response.json();

      expect(response.status).toBe(409);
      expect(body).toEqual({ error: "이미 등록된 닉네임입니다." });
      expect(mockPrisma.player.create).not.toHaveBeenCalled();
    });
  });
});
