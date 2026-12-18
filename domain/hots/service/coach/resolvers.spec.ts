import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  buildCoachDraftTimeline,
  CoachApiError,
  requireHeroParam,
  requireMapParam,
  resolveHeroParam,
  resolveMapParam,
  resolvePlayerByNickname,
} from "./resolvers";

describe("coach resolvers", () => {
  it("맵 enum, 한글 정식명, 약어를 모두 정규화한다", () => {
    expect(resolveMapParam("BattlefieldOfEternity")).toBe("BattlefieldOfEternity");
    expect(resolveMapParam("영원의 전쟁터")).toBe("BattlefieldOfEternity");
    expect(resolveMapParam("영전")).toBe("BattlefieldOfEternity");
    expect(resolveMapParam("용둥")).toBe("DragonShire");
    expect(resolveMapParam("  불지옥 신단  ")).toBe("InfernalShrines");
    expect(resolveMapParam("없는맵")).toBeNull();
  });

  it("존재하지 않는 맵을 requireMapParam에 넘기면 availableMaps와 함께 400 에러를 던진다", () => {
    expect(() => requireMapParam("알수없음")).toThrowError(CoachApiError);
    try {
      requireMapParam("알수없음");
    } catch (err) {
      expect(err).toBeInstanceOf(CoachApiError);
      const apiErr = err as CoachApiError;
      expect(apiErr.status).toBe(400);
      expect(Array.isArray(apiErr.details?.availableMaps)).toBe(true);
    }
  });

  it("영웅 enum, 한글명, 약어, 영문 표기를 모두 정규화한다", () => {
    expect(resolveHeroParam("ETC")).toBe("ETC");
    expect(resolveHeroParam("정타족")).toBe("ETC");
    expect(resolveHeroParam("정예 타우렌 족장")).toBe("ETC");
    expect(resolveHeroParam("리밍")).toBe("LiMing");
    expect(resolveHeroParam("li-ming")).toBe("LiMing");
    expect(resolveHeroParam("모랄")).toBe("LtMorales");
    expect(resolveHeroParam("길바")).toBe("TheLostVikings");
    expect(() => requireHeroParam("없는영웅")).toThrowError(CoachApiError);
  });

  it("닉네임을 대소문자 무관하게 찾고 실패 시 활동 중인 availableNicknames를 돌려준다", async () => {
    const prisma = {
      player: {
        findMany: vi.fn().mockResolvedValue([
          { id: "p1", nickname: "Alpha", withdrawnAt: null },
          { id: "p2", nickname: "OldMember", withdrawnAt: new Date("2025-01-01") },
        ]),
      },
    } as unknown as PrismaClient;

    const matched = await resolvePlayerByNickname(prisma, " alpha ");
    expect(matched).toEqual({ id: "p1", nickname: "Alpha", withdrawnAt: null });

    await expect(resolvePlayerByNickname(prisma, "Unknown")).rejects.toMatchObject({
      status: 404,
      details: { availableNicknames: ["Alpha"] },
    });
  });

  it("draftOrder가 모두 있으면 닉네임 기반 밴픽 타임라인을 만든다", () => {
    const timeline = buildCoachDraftTimeline([
      {
        teamNumber: 1,
        bans: [{ hero: "Johanna", draftOrder: 1 }],
        members: [{ hero: "Valla", position: "MAIN_DEALER", draftOrder: 3, player: { nickname: "Alpha" } }],
      },
      {
        teamNumber: 2,
        bans: [{ hero: "Rehgar", draftOrder: 2 }],
        members: [{ hero: "Muradin", position: "TANKER", draftOrder: 5, player: { nickname: "Beta" } }],
      },
    ]);

    expect(timeline).toEqual([
      { order: 1, kind: "ban", teamNumber: 1, hero: "Johanna", heroNameKo: "요한나" },
      { order: 2, kind: "ban", teamNumber: 2, hero: "Rehgar", heroNameKo: "레가르" },
      {
        order: 3,
        kind: "pick",
        teamNumber: 1,
        hero: "Valla",
        heroNameKo: "발라",
        role: "MAIN_DEALER",
        nickname: "Alpha",
      },
      { order: 4, kind: "skip" },
      {
        order: 5,
        kind: "pick",
        teamNumber: 2,
        hero: "Muradin",
        heroNameKo: "무라딘",
        role: "TANKER",
        nickname: "Beta",
      },
    ]);
  });

  it("draftOrder가 하나라도 null이면 null을 반환한다", () => {
    const timeline = buildCoachDraftTimeline([
      {
        teamNumber: 1,
        bans: [{ hero: "Johanna", draftOrder: null }],
        members: [{ hero: "Valla", position: "MAIN_DEALER", draftOrder: 1, player: { nickname: "Alpha" } }],
      },
    ]);

    expect(timeline).toBeNull();
  });
});
