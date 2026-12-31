import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrisma, mockFetchPlayerMap } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    match: {
      findMany: vi.fn(),
    },
    game: {
      findMany: vi.fn(),
    },
  },
  mockFetchPlayerMap: vi.fn(),
}));

vi.mock("@/config/prisma", () => ({
  prisma: mockPrisma,
}));

vi.mock("@/app/api/stats/utils/player", () => ({
  fetchPlayerMap: mockFetchPlayerMap,
}));

import { getMatchHistory } from "./history";

describe("getMatchHistory", () => {
  beforeEach(() => {
    mockPrisma.$queryRaw.mockReset().mockResolvedValue([]);
    mockPrisma.match.findMany.mockReset();
    mockPrisma.game.findMany.mockReset().mockResolvedValue([]);
    mockFetchPlayerMap.mockReset();
  });

  it("매치 히스토리를 응답 스키마로 변환한다", async () => {
    mockFetchPlayerMap.mockResolvedValue(
      new Map([
        ["p1", { id: "p1", name: "홍길동", nickname: "길동" }],
        ["p2", { id: "p2", name: "김철수", nickname: "철수" }],
      ]),
    );

    mockPrisma.match.findMany.mockResolvedValue([
      {
        id: "m1",
        playedAt: new Date("2026-02-10T00:00:00.000Z"),
        type: "LUNCH",
        winnerTeamNumber: 1,
        youtubeUrl: "https://www.youtube.com/watch?v=abcDEF12345",
        highlights: [
          {
            id: "h1",
            seconds: 84,
            note: "한타",
            createdAt: new Date("2026-02-10T00:10:00.000Z"),
          },
        ],
        teams: [
          {
            id: "mt1",
            teamNumber: 1,
            leaderId: "p1",
            members: [{ playerId: "p1" }],
          },
          {
            id: "mt2",
            teamNumber: 2,
            leaderId: "p2",
            members: [{ playerId: "p2" }],
          },
        ],
        games: [
          {
            id: "g1",
            gameNumber: 1,
            gameLength: 1000,
            map: "BattlefieldOfEternity",
            winnerTeamNumber: 1,
            teams: [
              {
                id: "gt1",
                teamNumber: 1,
                result: "WIN",
                teamLevel: 20,
                bans: [{ banOrder: 1, hero: "Ana" }],
                members: [
                  {
                    id: "gm1",
                    playerId: "p1",
                    position: "MAIN_DEALER",
                    hero: "Ana",
                    kills: 10,
                    deaths: 1,
                    takedowns: 12,
                    heroDamage: 50000,
                    siegeDamage: 10000,
                    healingDone: 0,
                    experienceContribution: 12000,
                    damageTaken: 8000,
                    timeCCdEnemyHeroes: 30,
                    timeSpentDead: 5,
                    mercCampCaptures: 0,
                    watchTowerCaptures: 1,
                  },
                ],
              },
              {
                id: "gt2",
                teamNumber: 2,
                result: "LOSE",
                teamLevel: 18,
                bans: [{ banOrder: 1, hero: "Jaina" }],
                members: [
                  {
                    id: "gm2",
                    playerId: "p2",
                    position: "HEALER",
                    hero: "Jaina",
                    kills: 2,
                    deaths: 6,
                    takedowns: 5,
                    heroDamage: 20000,
                    siegeDamage: 3000,
                    healingDone: 10000,
                    experienceContribution: 8000,
                    damageTaken: 12000,
                    timeCCdEnemyHeroes: 10,
                    timeSpentDead: 20,
                    mercCampCaptures: 0,
                    watchTowerCaptures: 0,
                  },
                ],
              },
            ],
          },
        ],
      },
    ]);

    const result = await getMatchHistory(10);

    expect(mockPrisma.match.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: undefined, take: 10 }));

    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("m1");
    expect(result[0]?.youtubeUrl).toBe("https://www.youtube.com/watch?v=abcDEF12345");
    expect(result[0]?.highlights).toEqual([
      {
        id: "h1",
        seconds: 84,
        note: "한타",
        createdAt: "2026-02-10T00:10:00.000Z",
      },
    ]);
    expect(result[0]?.teams[0]?.leader.nickname).toBe("길동");
    expect(result[0]?.games[0]?.teams[0]?.members[0]?.player.nickname).toBe("길동");
    expect(result[0]?.games[0]?.teams[0]?.members[0]?.rank).toBeGreaterThan(0);
    expect(result[0]?.games[0]?.timeline).toBeUndefined();
  });

  it("includeTimeline이 true일 때만 시계열을 조회해 파싱한다", async () => {
    mockFetchPlayerMap.mockResolvedValue(new Map());
    mockPrisma.match.findMany.mockResolvedValue([
      {
        id: "m1",
        playedAt: new Date("2026-12-16T00:00:00.000Z"),
        type: "DINNER",
        winnerTeamNumber: 1,
        youtubeUrl: null,
        highlights: [],
        teams: [],
        games: [{ id: "g1", gameNumber: 1, gameLength: 600, map: "SkyTemple", winnerTeamNumber: 1, teams: [] }],
      },
    ]);
    const timeline = {
      samples: [
        { seconds: 0, team1Level: 1, team2Level: 1, team1Xp: 0, team2Xp: 0 },
        { seconds: 60, team1Level: 2, team2Level: 2, team1Xp: 1500, team2Xp: 1200 },
      ],
      kills: [{ seconds: 45, killerTeam: 1, victimHero: "Jaina" }],
    };
    mockPrisma.game.findMany
      .mockResolvedValueOnce([{ id: "g1", matchId: "m1" }])
      .mockResolvedValueOnce([{ id: "g1", timeline }]);

    const result = await getMatchHistory(1, { matchId: "m1", includeTimeline: true });
    expect(result[0]?.games[0]?.timeline).toEqual(timeline);
  });

  it("matchId를 주면 해당 내전만 조회한다", async () => {
    mockPrisma.match.findMany.mockResolvedValue([]);
    await getMatchHistory(10, { matchId: "m9" });
    expect(mockPrisma.match.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "m9" } }));
  });

  it("피드백 유무를 내전·판 단위 플래그로 싣고 본문은 싣지 않는다", async () => {
    const game = (id: string, gameNumber: number) => ({
      id,
      gameNumber,
      gameLength: 600,
      map: "SkyTemple",
      winnerTeamNumber: 1,
      teams: [],
    });
    const match = (id: string, games: ReturnType<typeof game>[]) => ({
      id,
      playedAt: new Date("2026-12-16T00:00:00.000Z"),
      type: "DINNER",
      winnerTeamNumber: 1,
      youtubeUrl: null,
      highlights: [],
      teams: [],
      games,
    });
    mockFetchPlayerMap.mockResolvedValue(new Map());
    mockPrisma.match.findMany
      .mockResolvedValueOnce([match("m1", [game("g1", 1), game("g2", 2)]), match("m2", [game("g3", 1)]), match("m3", [game("g4", 1)])])
      .mockResolvedValueOnce([{ id: "m3" }]);
    mockPrisma.game.findMany.mockResolvedValue([{ id: "g2", matchId: "m1" }]);

    const result = await getMatchHistory(10);

    expect(result.map((m) => m.hasFeedback)).toEqual([true, false, true]);
    expect(result[0]?.games.map((g) => g.hasFeedback)).toEqual([false, true]);
    expect(result[2]?.games[0]?.hasFeedback).toBe(false);
    expect(mockPrisma.game.findMany).toHaveBeenCalledWith({
      where: {
        matchId: { in: ["m1", "m2", "m3"] },
        OR: [{ feedback: { not: null } }, { draftFeedback: { not: null } }],
      },
      select: { id: true, matchId: true },
    });
    expect(mockPrisma.match.findMany).toHaveBeenLastCalledWith({
      where: { id: { in: ["m1", "m2", "m3"] }, summary: { not: null } },
      select: { id: true },
    });
  });

  it("진영이 바뀐 판도 원래 팀 번호로 팀·승자·시계열을 맞춘다", async () => {
    mockFetchPlayerMap.mockResolvedValue(new Map());
    const gameTeam = (id: string, teamNumber: number, sourceMatchTeamId: string, result: string) => ({
      id,
      teamNumber,
      sourceMatchTeamId,
      result,
      teamLevel: 20,
      bans: [],
      members: [],
    });
    mockPrisma.match.findMany.mockResolvedValue([
      {
        id: "m1",
        playedAt: new Date("2026-12-16T00:00:00.000Z"),
        type: "DINNER",
        winnerTeamNumber: 1,
        youtubeUrl: null,
        highlights: [],
        teams: [
          { id: "mt1", teamNumber: 1, leaderId: "p1", members: [] },
          { id: "mt2", teamNumber: 2, leaderId: "p2", members: [] },
        ],
        games: [
          {
            id: "g1",
            gameNumber: 1,
            gameLength: 600,
            map: "SkyTemple",
            winnerTeamNumber: 1,
            teams: [gameTeam("g1-1", 1, "mt1", "WIN"), gameTeam("g1-2", 2, "mt2", "LOSE")],
          },
          {
            id: "g2",
            gameNumber: 2,
            gameLength: 600,
            map: "SkyTemple",
            winnerTeamNumber: 2,
            teams: [gameTeam("g2-1", 1, "mt2", "LOSE"), gameTeam("g2-2", 2, "mt1", "WIN")],
          },
        ],
      },
    ]);
    mockPrisma.game.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: "g2",
        timeline: {
          samples: [{ seconds: 60, team1Level: 2, team2Level: 3, team1Xp: 1000, team2Xp: 2000 }],
          kills: [{ seconds: 45, killerTeam: 2, victimHero: "Jaina" }],
        },
      },
    ]);

    const [match] = await getMatchHistory(1, { matchId: "m1", includeTimeline: true });

    expect(match.games.map((game) => game.winnerTeamNumber)).toEqual([1, 1]);
    expect(match.games[0].teams.map((team) => [team.id, team.teamNumber])).toEqual([
      ["g1-1", 1],
      ["g1-2", 2],
    ]);
    expect(match.games[1].teams.map((team) => [team.id, team.teamNumber, team.result])).toEqual([
      ["g2-2", 1, "WIN"],
      ["g2-1", 2, "LOSE"],
    ]);
    expect(match.games[1].timeline).toEqual({
      samples: [{ seconds: 60, team1Level: 3, team2Level: 2, team1Xp: 2000, team2Xp: 1000 }],
      kills: [{ seconds: 45, killerTeam: 1, victimHero: "Jaina" }],
    });
  });
});
