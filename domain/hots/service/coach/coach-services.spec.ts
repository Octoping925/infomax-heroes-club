import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { getCoachCatalog } from "./catalog";
import { getCoachDraftReviews } from "./draft-reviews";
import { getCoachHeroIntel } from "./hero";
import { getCoachMapIntel } from "./map";
import { getCoachMatchupBrief } from "./matchup";
import { getCoachPlayerProfile } from "./player";

describe("coach domain services", () => {
  it("getCoachCatalog는 활동 선수(실명 제외), 맵, 영웅, 역할 사전을 반환한다", async () => {
    const prisma = {
      player: {
        findMany: vi.fn().mockResolvedValue([
          { id: "p1", nickname: "Alpha" },
          { id: "p2", nickname: "Beta" },
        ]),
      },
      gameTeamMember: {
        findMany: vi.fn().mockResolvedValue([
          { playerId: "p1", hero: "Valla", position: "MAIN_DEALER", gameTeam: { result: "WIN" } },
          { playerId: "p1", hero: "Valla", position: "MAIN_DEALER", gameTeam: { result: "LOSE" } },
        ]),
      },
      game: {
        groupBy: vi.fn().mockResolvedValue([{ map: "BattlefieldOfEternity", _count: { _all: 12 } }]),
      },
    } as unknown as PrismaClient;

    const result = await getCoachCatalog(prisma);

    expect(result.players[0]).toMatchObject({
      nickname: "Alpha",
      totalGames: 2,
      winRate: 50,
      primaryRole: "MAIN_DEALER",
      primaryRoleNameKo: "메인딜러",
    });
    expect(result.maps[0]).toEqual({
      map: "BattlefieldOfEternity",
      nameKo: "영원의 전쟁터",
      scrimGames: 12,
    });
    expect(result.heroes.length).toBeGreaterThan(80);
    expect(JSON.stringify(result)).not.toContain("playerName");
  });

  it("getCoachPlayerProfile은 영웅 풀, 특정 맵 집중 분석, 피밴 통계를 계산한다", async () => {
    const prisma = {
      player: {
        findMany: vi.fn().mockResolvedValue([{ id: "p1", nickname: "Alpha", withdrawnAt: null }]),
      },
      gameTeamMember: {
        findMany: vi.fn().mockResolvedValue([
          {
            hero: "Valla",
            position: "MAIN_DEALER",
            kills: 6,
            deaths: 2,
            takedowns: 14,
            dpm: 3200,
            heroDamage: 64000,
            siegeDamage: 50000,
            healingDone: 0,
            experienceContribution: 12000,
            draftOrder: 5,
            gameTeam: {
              result: "WIN",
              game: {
                map: "BattlefieldOfEternity",
                gameNumber: 2,
                match: { type: "LUNCH", playedAt: new Date("2026-12-10T03:00:00Z") },
              },
            },
          },
          {
            hero: "Valla",
            position: "MAIN_DEALER",
            kills: 4,
            deaths: 4,
            takedowns: 8,
            dpm: 2800,
            heroDamage: 56000,
            siegeDamage: 40000,
            healingDone: 0,
            experienceContribution: 10000,
            draftOrder: 7,
            gameTeam: {
              result: "LOSE",
              game: {
                map: "SkyTemple",
                gameNumber: 1,
                match: { type: "LUNCH", playedAt: new Date("2026-12-01T03:00:00Z") },
              },
            },
          },
        ]),
      },
      gameTeamBan: {
        findMany: vi.fn().mockResolvedValue([
          {
            hero: "Valla",
            gameTeam: {
              teamNumber: 2,
              game: {
                map: "BattlefieldOfEternity",
                teams: [
                  { teamNumber: 1, members: [{ playerId: "p1" }] },
                  { teamNumber: 2, members: [] },
                ],
              },
            },
          },
        ]),
      },
    } as unknown as PrismaClient;

    const profile = await getCoachPlayerProfile(prisma, { nickname: "alpha", map: "영전" });

    expect(profile.nickname).toBe("Alpha");
    expect(profile.overall.totalGames).toBe(2);
    expect(profile.overall.winRate).toBe(50);
    expect(profile.selectedMapFocus?.map).toBe("BattlefieldOfEternity");
    expect(profile.selectedMapFocus?.overallOnMap.wins).toBe(1);
    expect(profile.targetBansReceived).toEqual([
      {
        hero: "Valla",
        heroNameKo: "발라",
        totalBans: 1,
        mapBans: 1,
        playerGamesOnHero: 2,
        playerWinRateOnHero: 50,
      },
    ]);
  });

  it("getCoachMapIntel은 내전 픽/밴/시너지와 최근 밴픽 피드백을 묶어 반환한다", async () => {
    const prisma = {
      game: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "g1",
            matchId: "m1",
            gameNumber: 1,
            gameLength: 1100,
            winnerTeamNumber: 1,
            draftFeedback: "1선픽 발라에 탱커 보강이 좋았다.",
            feedback: null,
            match: { playedAt: new Date("2026-12-10T03:00:00Z") },
            teams: [
              {
                teamNumber: 1,
                result: "WIN",
                bans: [{ hero: "Johanna", banOrder: 1, draftOrder: 1 }],
                members: [
                  { hero: "Valla", position: "MAIN_DEALER", draftOrder: 3, player: { nickname: "Alpha" } },
                  { hero: "Rehgar", position: "HEALER", draftOrder: 4, player: { nickname: "Beta" } },
                ],
              },
              {
                teamNumber: 2,
                result: "LOSE",
                bans: [{ hero: "ETC", banOrder: 1, draftOrder: 2 }],
                members: [{ hero: "Muradin", position: "TANKER", draftOrder: 5, player: { nickname: "Gamma" } }],
              },
            ],
          },
        ]),
      },
      heroMetaSnapshot: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const intel = await getCoachMapIntel(prisma, { map: "영전", minGames: 1 });

    expect(intel.map).toBe("BattlefieldOfEternity");
    expect(intel.totalScrimGames).toBe(1);
    expect(intel.scrimMostBanned[0]).toMatchObject({ hero: "Johanna", banCount: 1 });
    expect(intel.scrimHeroStats.find((h) => h.hero === "Valla")?.earlyPickCount).toBe(1);
    expect(intel.scrimTopDuos[0]).toMatchObject({ heroA: "Rehgar", heroB: "Valla", winRate: 100 });
    expect(intel.recentDrafts[0].draftFeedback).toBe("1선픽 발라에 탱커 보강이 좋았다.");
    expect(intel.recentDrafts[0].draftTimeline?.length).toBe(5);
  });

  it("getCoachHeroIntel은 장인, 상성, 시너지, 맵 성적을 계산한다", async () => {
    const prisma = {
      game: {
        findMany: vi.fn().mockResolvedValue([
          {
            map: "SkyTemple",
            match: { playedAt: new Date("2026-12-10T03:00:00Z") },
            teams: [
              {
                teamNumber: 1,
                result: "WIN",
                bans: [],
                members: [
                  { hero: "Valla", dpm: 3500, deaths: 1, player: { nickname: "Alpha" } },
                  { hero: "Rehgar", dpm: 900, deaths: 2, player: { nickname: "Beta" } },
                ],
              },
              {
                teamNumber: 2,
                result: "LOSE",
                bans: [{ hero: "Valla" }],
                members: [{ hero: "Muradin", dpm: 1200, deaths: 4, player: { nickname: "Gamma" } }],
              },
            ],
          },
          {
            map: "SkyTemple",
            match: { playedAt: new Date("2026-12-09T03:00:00Z") },
            teams: [
              {
                teamNumber: 1,
                result: "LOSE",
                bans: [],
                members: [
                  { hero: "Valla", dpm: 2500, deaths: 5, player: { nickname: "Alpha" } },
                  { hero: "Malfurion", dpm: 700, deaths: 3, player: { nickname: "Beta" } },
                ],
              },
              {
                teamNumber: 2,
                result: "WIN",
                bans: [],
                members: [{ hero: "Anubarak", dpm: 1100, deaths: 1, player: { nickname: "Gamma" } }],
              },
            ],
          },
        ]),
      },
      heroMetaSnapshot: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    } as unknown as PrismaClient;

    const intel = await getCoachHeroIntel(prisma, { hero: "발라", minGames: 1 });

    expect(intel.hero).toBe("Valla");
    expect(intel.scrimOverall).toMatchObject({ totalGames: 2, wins: 1, losses: 1, banCount: 1 });
    expect(intel.players[0]).toMatchObject({ nickname: "Alpha", totalGames: 2, avgDpm: 3000 });
    expect(intel.counters[0]).toMatchObject({ opponentHero: "Anubarak", winRate: 0 });
    expect(intel.strongAgainst[0]).toMatchObject({ opponentHero: "Muradin", winRate: 100 });
  });

  it("getCoachDraftReviews는 밴픽 피드백과 닉네임 기반 팀 구성을 반환한다", async () => {
    const prisma = {
      player: {
        findMany: vi.fn().mockResolvedValue([{ id: "p1", nickname: "Alpha", withdrawnAt: null }]),
      },
      game: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "g1",
            matchId: "m1",
            gameNumber: 1,
            gameLength: 980,
            map: "InfernalShrines",
            winnerTeamNumber: 1,
            draftFeedback: "신단 클리어 픽을 먼저 확보한 게 컸다.",
            feedback: "오브젝트 타이밍 합류 좋음",
            match: {
              playedAt: new Date("2026-12-12T03:00:00Z"),
              type: "LUNCH",
              summary: "점심 내전 요약",
            },
            teams: [
              {
                teamNumber: 1,
                result: "WIN",
                bans: [{ hero: "Johanna", banOrder: 1, draftOrder: 1 }],
                members: [
                  {
                    hero: "Kerrigan",
                    position: "SUB_DEALER",
                    draftOrder: 2,
                    kills: 8,
                    deaths: 2,
                    takedowns: 15,
                    player: { nickname: "Alpha" },
                  },
                ],
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaClient;

    const result = await getCoachDraftReviews(prisma, { map: "신단", player: "Alpha", hero: "케리건" });

    expect(result.count).toBe(1);
    expect(result.filters).toMatchObject({
      map: "InfernalShrines",
      player: "Alpha",
      hero: "Kerrigan",
      onlyWithFeedback: true,
    });
    expect(result.reviews[0].draftFeedback).toBe("신단 클리어 픽을 먼저 확보한 게 컸다.");
    expect(result.reviews[0].teams[0].picks[0].nickname).toBe("Alpha");
  });

  it("getCoachMatchupBrief는 실명(playerName)을 절대 노출하지 않고 맵별 피드백을 포함한다", async () => {
    const secretRealName = "홍길동비밀실명";
    const prisma = {
      player: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([
            { id: "p1", nickname: "Alpha", withdrawnAt: null },
            { id: "p2", nickname: "Beta", withdrawnAt: null },
          ])
          .mockResolvedValueOnce([
            { id: "p1", name: secretRealName, nickname: "Alpha" },
            { id: "p2", name: "김철수비밀실명", nickname: "Beta" },
          ]),
      },
      gameTeamMember: {
        findMany: vi.fn().mockResolvedValue([
          {
            playerId: "p1",
            hero: "Valla",
            position: "MAIN_DEALER",
            heroDamage: 60000,
            dpm: 3000,
            gameTeam: {
              result: "WIN",
              game: {
                id: "g1",
                map: "SkyTemple",
                gameNumber: 1,
                matchId: "m1",
                match: { playedAt: new Date("2026-12-10T03:00:00Z") },
              },
            },
          },
          {
            playerId: "p2",
            hero: "Muradin",
            position: "TANKER",
            heroDamage: 30000,
            dpm: 1500,
            gameTeam: {
              result: "LOSE",
              game: {
                id: "g1",
                map: "SkyTemple",
                gameNumber: 1,
                matchId: "m1",
                match: { playedAt: new Date("2026-12-10T03:00:00Z") },
              },
            },
          },
        ]),
      },
      match: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      gameTeamBan: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      heroMetaSnapshot: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      game: {
        findMany: vi.fn().mockResolvedValue([
          {
            map: "SkyTemple",
            gameNumber: 1,
            winnerTeamNumber: 1,
            draftFeedback: "글로벌 운영 픽이 핵심이었다.",
            feedback: null,
            match: { playedAt: new Date("2026-12-10T03:00:00Z") },
            teams: [
              {
                teamNumber: 1,
                result: "WIN",
                bans: [{ hero: "Dehaka" }],
                members: [{ hero: "Valla", position: "MAIN_DEALER", player: { nickname: "Alpha" } }],
              },
            ],
          },
        ]),
      },
    } as unknown as PrismaClient;

    const brief = await getCoachMatchupBrief(prisma, {
      allyNicknames: ["alpha"],
      enemyNicknames: ["beta"],
      maps: ["하늘사원"],
    });

    const serialized = JSON.stringify(brief);
    expect(serialized).not.toContain(secretRealName);
    expect(serialized).not.toContain("김철수비밀실명");
    expect(serialized).not.toContain("playerName");
    expect(brief.allyTeam.roster[0].nickname).toBe("Alpha");
    expect(brief.matchup.selectedMapPlans[0].map).toBe("SkyTemple");
    expect(brief.matchup.selectedMapPlans[0].recentMapFeedbacks[0].draftFeedback).toBe("글로벌 운영 픽이 핵심이었다.");
  });
});
