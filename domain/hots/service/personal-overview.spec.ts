import { describe, expect, it } from "vitest";
import {
  buildPlayerHeroTalents,
  buildPlayerOverview,
  type OverviewGameMemberRecord,
  type OverviewGameRecord,
  type OverviewMatchRecord,
  type OverviewPlayerRecord,
} from "./personal-overview";
import { resolveNextScrimTier, resolveScrimTierByScore } from "@/app/stats/utils/scrim-tier";
import { GameMap, GameResult, Hero, HeroRole, MatchType } from "@/domain/hots/models";

function makePlayer(id: string, name: string, nickname: string): OverviewPlayerRecord {
  return { id, name, nickname, withdrawnAt: null };
}

function makeMember(
  id: string,
  playerId: string,
  overrides: Partial<OverviewGameMemberRecord> = {},
): OverviewGameMemberRecord {
  return {
    id,
    playerId,
    hero: "Muradin",
    position: HeroRole.TANKER,
    kills: 2,
    deaths: 2,
    takedowns: 10,
    heroDamage: 30_000,
    siegeDamage: 20_000,
    damageTaken: 60_000,
    healingDone: 0,
    experienceContribution: 12_000,
    timeSpentDead: 60,
    timeCCdEnemyHeroes: 30,
    dpm: 1500,
    mercCampCaptures: 1,
    watchTowerCaptures: 0,
    regenGlobes: 20,
    draftOrder: null,
    ...overrides,
  };
}

describe("personal-overview service", () => {
  const alice = makePlayer("p1", "김영희", "alice");
  const bob = makePlayer("p2", "이철수", "bob");
  const carol = makePlayer("p3", "박민수", "carol");
  const dave = makePlayer("p4", "최지훈", "dave");
  const players = [alice, bob, carol, dave];

  function createSampleMatch(
    id: string,
    playedAt: string,
    type: MatchType,
    winnerTeamNumber: number,
    leaderTeam1: string,
    team1Members: string[],
    team2Members: string[],
  ): OverviewMatchRecord {
    const date = new Date(playedAt);
    return {
      id,
      type,
      playedAt: date,
      createdAt: date,
      winnerTeamNumber,
      summary: null,
      teams: [
        {
          id: `${id}-t1`,
          teamNumber: 1,
          leaderId: leaderTeam1,
          members: team1Members.map((playerId) => ({ playerId })),
        },
        {
          id: `${id}-t2`,
          teamNumber: 2,
          leaderId: team2Members[0],
          members: team2Members.map((playerId) => ({ playerId })),
        },
      ],
    };
  }

  it("computes standings, situation stats, roles, OP rank, KP%, dead time, target bans, draft order, and relations", () => {
    const matches: OverviewMatchRecord[] = [
      createSampleMatch("m1", "2026-03-01T03:00:00Z", MatchType.LUNCH, 1, "p1", ["p1", "p2"], ["p3", "p4"]),
      createSampleMatch("m2", "2026-03-05T03:00:00Z", MatchType.LUNCH, 1, "p1", ["p1", "p2"], ["p3", "p4"]),
      createSampleMatch("m3", "2026-03-10T10:00:00Z", MatchType.DINNER, 2, "p2", ["p1", "p2"], ["p3", "p4"]),
      createSampleMatch("m4", "2026-03-15T10:00:00Z", MatchType.DINNER, 1, "p1", ["p1", "p2"], ["p3", "p4"]),
    ];

    const games: OverviewGameRecord[] = [
      {
        id: "g1",
        matchId: "m1",
        gameNumber: 1,
        gameLength: 1200, // 20 min
        map: GameMap.SkyTemple,
        feedback: "좋은 운영이었습니다.",
        draftFeedback: null,
        match: { type: MatchType.LUNCH, playedAt: matches[0].playedAt, summary: null },
        teams: [
          {
            teamNumber: 1,
            sourceMatchTeamId: "m1-t1",
            result: GameResult.WIN,
            bans: [{ hero: "Diablo" }],
            members: [
              makeMember("g1-p1", "p1", {
                hero: "Jaina",
                position: HeroRole.MAIN_DEALER,
                kills: 6,
                deaths: 1,
                takedowns: 12,
                heroDamage: 80_000,
                damageTaken: 10_000,
                experienceContribution: 18_000,
                timeSpentDead: 24,
                draftOrder: 5,
              }),
              makeMember("g1-p2", "p2", {
                hero: "Muradin",
                position: HeroRole.TANKER,
                kills: 6,
                deaths: 3,
                takedowns: 10,
                heroDamage: 20_000,
                damageTaken: 90_000,
                timeSpentDead: 120,
                draftOrder: 7,
              }),
            ],
          },
          {
            teamNumber: 2,
            sourceMatchTeamId: "m1-t2",
            result: GameResult.LOSE,
            bans: [{ hero: "Jaina" }],
            members: [
              makeMember("g1-p3", "p3", {
                hero: "Valla",
                position: HeroRole.MAIN_DEALER,
                kills: 2,
                deaths: 5,
                takedowns: 3,
                heroDamage: 40_000,
                timeSpentDead: 180,
                draftOrder: 6,
              }),
              makeMember("g1-p4", "p4", {
                hero: "Anduin",
                position: HeroRole.HEALER,
                kills: 1,
                deaths: 5,
                takedowns: 3,
                healingDone: 70_000,
                timeSpentDead: 180,
                draftOrder: 12,
              }),
            ],
          },
        ],
      },
      {
        id: "g2",
        matchId: "m2",
        gameNumber: 1,
        gameLength: 1200,
        map: GameMap.SkyTemple,
        feedback: null,
        draftFeedback: null,
        match: { type: MatchType.LUNCH, playedAt: matches[1].playedAt, summary: null },
        teams: [
          {
            teamNumber: 1,
            sourceMatchTeamId: "m2-t1",
            result: GameResult.WIN,
            bans: [],
            members: [
              makeMember("g2-p1", "p1", {
                hero: "Jaina",
                position: HeroRole.MAIN_DEALER,
                kills: 5,
                deaths: 1,
                takedowns: 9,
                heroDamage: 75_000,
                timeSpentDead: 24,
              }),
              makeMember("g2-p2", "p2", {
                hero: "ETC",
                position: HeroRole.TANKER,
                kills: 5,
                deaths: 2,
                takedowns: 8,
                damageTaken: 85_000,
                timeSpentDead: 100,
              }),
            ],
          },
          {
            teamNumber: 2,
            sourceMatchTeamId: "m2-t2",
            result: GameResult.LOSE,
            bans: [{ hero: "Jaina" }],
            members: [
              makeMember("g2-p3", "p3", { hero: "Raynor", position: HeroRole.MAIN_DEALER, kills: 2, deaths: 5 }),
              makeMember("g2-p4", "p4", {
                hero: "Uther",
                position: HeroRole.HEALER,
                kills: 1,
                deaths: 5,
                healingDone: 65_000,
              }),
            ],
          },
        ],
      },
      {
        id: "g3",
        matchId: "m3",
        gameNumber: 1,
        gameLength: 0, // 수동 입력 (gameLength = 0) -> 분당 지표/데스시간 비율에서 제외되어야 함
        map: GameMap.CursedHollow,
        feedback: null,
        draftFeedback: null,
        match: { type: MatchType.DINNER, playedAt: matches[2].playedAt, summary: null },
        teams: [
          {
            teamNumber: 1,
            sourceMatchTeamId: "m3-t2", // switched team!
            result: GameResult.LOSE,
            bans: [],
            members: [
              makeMember("g3-p1", "p1", {
                hero: "Dehaka",
                position: HeroRole.OFFLANER,
                kills: 4,
                deaths: 1,
                takedowns: 8,
                heroDamage: 50_000,
                siegeDamage: 90_000,
                experienceContribution: 22_000,
                timeSpentDead: 0,
              }),
              makeMember("g3-p2", "p2", {
                hero: "Rehgar",
                position: HeroRole.HEALER,
                kills: 1,
                deaths: 4,
                takedowns: 5,
                healingDone: 55_000,
              }),
            ],
          },
          {
            teamNumber: 2,
            sourceMatchTeamId: "m3-t1",
            result: GameResult.WIN,
            bans: [{ hero: "Jaina" }],
            members: [
              makeMember("g3-p3", "p3", { hero: "Valla", position: HeroRole.MAIN_DEALER, kills: 5, deaths: 2 }),
              makeMember("g3-p4", "p4", { hero: "Muradin", position: HeroRole.TANKER, kills: 2, deaths: 3 }),
            ],
          },
        ],
      },
    ];

    const overview = buildPlayerOverview({
      targetPlayer: alice,
      players,
      matches,
      games,
    });

    // Standings & win rates
    expect(overview.matchStats).toEqual({
      totalGames: 4,
      wins: 3,
      losses: 1,
      draws: 0,
      winRate: 75,
    });
    expect(overview.matchStreak).toEqual({ result: GameResult.WIN, count: 1 });
    expect(overview.standing.rank).toBe(1);
    expect(overview.standing.totalRankedPlayers).toBe(4);

    // Situation stats
    expect(overview.situationStats.lunch).toMatchObject({ totalGames: 2, wins: 2, winRate: 100 });
    expect(overview.situationStats.dinner).toMatchObject({ totalGames: 2, wins: 1, winRate: 50 });
    expect(overview.situationStats.leader).toMatchObject({ totalGames: 3, wins: 3, winRate: 100 });
    expect(overview.situationStats.member).toMatchObject({ totalGames: 1, wins: 0, winRate: 0 });
    expect(overview.situationStats.originalTeam).toMatchObject({ totalGames: 2, wins: 2, winRate: 100 });
    expect(overview.situationStats.switchedTeam).toMatchObject({ totalGames: 1, wins: 0, winRate: 0 });

    // Roles
    expect(overview.primaryRole).toBe(HeroRole.MAIN_DEALER);
    const mainDealerRole = overview.roleStats.find((r) => r.role === HeroRole.MAIN_DEALER);
    expect(mainDealerRole).toMatchObject({ totalGames: 2, wins: 2, winRate: 100, share: 66.7 });

    // Performance excludes gameLength=0 from timed metrics
    expect(overview.performance.totalGames).toBe(3);
    expect(overview.performance.timedGames).toBe(2);
    expect(overview.performance.deadTimeRatio).toBe(2); // 24 / 1200 = 2%
    expect(overview.performance.mvpCount).toBe(2);
    expect(overview.performance.aceCount).toBe(1);

    // KDA = 총 킬관여 / 총 데스 (킬을 따로 더하지 않는다)
    const myMembers = games.flatMap((g) => g.teams.flatMap((t) => t.members)).filter((m) => m.playerId === "p1");
    const takedowns = myMembers.reduce((sum, m) => sum + m.takedowns, 0);
    const deaths = myMembers.reduce((sum, m) => sum + m.deaths, 0);
    expect(overview.performance.kda).toBeCloseTo(takedowns / deaths, 2);

    // Hero mastery & maps
    expect(overview.heroStats[0]).toMatchObject({
      hero: "Jaina",
      totalGames: 2,
      wins: 2,
      primaryRole: HeroRole.MAIN_DEALER,
      mvpCount: 2,
    });
    expect(overview.mapStats[0]).toMatchObject({
      map: GameMap.SkyTemple,
      totalGames: 2,
      wins: 2,
    });
    expect(overview.mapStats[0].topHeroes[0]?.hero).toBe("Jaina");

    // Recent games ordered newest first + feedback flag
    expect(overview.recentGames.map((g) => g.gameId)).toEqual(["g3", "g2", "g1"]);
    expect(overview.recentGames.find((g) => g.gameId === "g1")?.hasFeedback).toBe(true);
    expect(overview.recentGames.find((g) => g.gameId === "g2")?.hasFeedback).toBe(false);

    // Target bans (Jaina banned 3 times by opponent while Alice played Jaina 2 times)
    expect(overview.insights.targetBans).toHaveLength(1);
    expect(overview.insights.targetBans[0]).toMatchObject({
      hero: "Jaina",
      banCount: 3,
      banRate: 100,
      playerGames: 2,
    });

    // Relations (Bob played 4 matches with Alice, 75% win rate)
    expect(overview.insights.bestTeammates[0]).toMatchObject({
      playerId: "p2",
      totalMatches: 4,
      winRate: 75,
    });
    // Carol & Dave lost 3 of 4 against Alice -> Alice won 75% against them -> not tough opponents
    expect(overview.insights.toughOpponents).toEqual([]);
  });

  it("handles empty player records cleanly without NaN or crashes", () => {
    const overview = buildPlayerOverview({
      targetPlayer: alice,
      players,
      matches: [],
      games: [],
    });

    expect(overview.matchStats).toMatchObject({ totalGames: 0, winRate: null });
    expect(overview.performance.kda).toBeNull();
    expect(overview.gameStats.totalGames).toBe(0);
    expect(overview.standing.rank).toBeNull();
    expect(overview.primaryRole).toBeNull();
    expect(overview.performance.deadTimeRatio).toBeNull();
    expect(overview.performance.killParticipation).toBeNull();
    expect(overview.heroStats).toEqual([]);
    expect(overview.mapStats).toEqual([]);
    expect(overview.styleTags).toEqual([]);
  });

  it("aggregates hero talent builds and flags global meta matches", () => {
    const result = buildPlayerHeroTalents({
      playerId: "p1",
      playerNickname: "alice",
      hero: "Jaina",
      games: [
        {
          result: GameResult.WIN,
          playedAt: new Date("2026-03-01T00:00:00Z"),
          talents: [
            { tier: 1, rawCode: "JainaFingersOfFrost", talentKey: "fingers-of-frost" },
            { tier: 4, rawCode: "JainaArcaneIntellect", talentKey: "arcane-intellect" },
            { tier: 7, rawCode: "JainaIcefuryWand", talentKey: "icefury-wand" },
            { tier: 10, rawCode: "JainaRingOfFrost", talentKey: "ring-of-frost" },
          ],
        },
        {
          result: GameResult.WIN,
          playedAt: new Date("2026-03-05T00:00:00Z"),
          talents: [
            { tier: 1, rawCode: "JainaFingersOfFrost", talentKey: "fingers-of-frost" },
            { tier: 4, rawCode: "JainaArcaneIntellect", talentKey: "arcane-intellect" },
            { tier: 7, rawCode: "JainaIcefuryWand", talentKey: "icefury-wand" },
            { tier: 10, rawCode: "JainaRingOfFrost", talentKey: "ring-of-frost" },
          ],
        },
        {
          result: GameResult.LOSE,
          playedAt: new Date("2026-03-06T00:00:00Z"),
          talents: [],
        },
      ],
      globalMetaPatch: "2.55",
      globalMetaBuilds: [
        {
          games: 100,
          wins: 55,
          losses: 45,
          winRate: 55,
          buildCopyCode: null,
          talents: [
            {
              tier: 1,
              title: "Fingers of Frost",
              talentName: "fingers-of-frost",
              description: "",
              hotkey: null,
              cooldown: null,
              sort: 1,
              icon: null,
            },
            {
              tier: 4,
              title: "Arcane Intellect",
              talentName: "arcane-intellect",
              description: "",
              hotkey: null,
              cooldown: null,
              sort: 1,
              icon: null,
            },
            {
              tier: 7,
              title: "Icefury Wand",
              talentName: "icefury-wand",
              description: "",
              hotkey: null,
              cooldown: null,
              sort: 1,
              icon: null,
            },
            {
              tier: 10,
              title: "Ring of Frost",
              talentName: "ring-of-frost",
              description: "",
              hotkey: null,
              cooldown: null,
              sort: 1,
              icon: null,
            },
          ],
        },
      ],
    });

    expect(result.totalTalentGames).toBe(2);
    expect(result.builds).toHaveLength(1);
    expect(result.builds[0]).toMatchObject({
      totalGames: 2,
      wins: 2,
      winRate: 100,
      matchesGlobalMeta: true,
    });
  });

  it("splits early/late draft order, finds tough opponents, and derives style tags", () => {
    const p5 = makePlayer("p5", "정다은", "eve");
    const p6 = makePlayer("p6", "한서준", "frank");
    const sixPlayers = [...players, p5, p6];

    const matches: OverviewMatchRecord[] = [
      createSampleMatch("m1", "2026-04-01T03:00:00Z", MatchType.LUNCH, 1, "p1", ["p1", "p2", "p5"], ["p3", "p4", "p6"]),
      createSampleMatch("m2", "2026-04-02T03:00:00Z", MatchType.LUNCH, 2, "p2", ["p1", "p2", "p5"], ["p3", "p4", "p6"]),
      createSampleMatch("m3", "2026-04-03T03:00:00Z", MatchType.LUNCH, 2, "p2", ["p1", "p2", "p5"], ["p3", "p4", "p6"]),
      createSampleMatch(
        "m4",
        "2026-04-04T10:00:00Z",
        MatchType.DINNER,
        2,
        "p2",
        ["p1", "p2", "p5"],
        ["p3", "p4", "p6"],
      ),
      createSampleMatch(
        "m5",
        "2026-04-05T10:00:00Z",
        MatchType.DINNER,
        2,
        "p2",
        ["p1", "p2", "p5"],
        ["p3", "p4", "p6"],
      ),
    ];

    const roles: HeroRole[] = [
      HeroRole.TANKER,
      HeroRole.OFFLANER,
      HeroRole.MAIN_DEALER,
      HeroRole.HEALER,
      HeroRole.TANKER,
    ];
    const heroes: Hero[] = ["Muradin", "Dehaka", "Jaina", "Anduin", "Johanna"];
    const aliceDraftOrders = [5, 6, 12, 13, 14];

    const games: OverviewGameRecord[] = matches.map((m, idx) => ({
      id: `g${idx + 1}`,
      matchId: m.id,
      gameNumber: 1,
      gameLength: 1000,
      map: GameMap.SkyTemple,
      feedback: null,
      draftFeedback: null,
      match: { type: m.type, playedAt: m.playedAt, summary: null },
      teams: [
        {
          teamNumber: 1,
          sourceMatchTeamId: `${m.id}-t1`,
          result: m.winnerTeamNumber === 1 ? GameResult.WIN : GameResult.LOSE,
          bans: [],
          members: [
            makeMember(`g${idx}-p1`, "p1", {
              hero: heroes[idx],
              position: roles[idx],
              timeSpentDead: 10, // 1% dead time -> survivor!
              draftOrder: aliceDraftOrders[idx],
            }),
            makeMember(`g${idx}-p2`, "p2", { timeSpentDead: 150, draftOrder: 7 }),
            makeMember(`g${idx}-p5`, "p5", { timeSpentDead: 160, draftOrder: 8 }),
          ],
        },
        {
          teamNumber: 2,
          sourceMatchTeamId: `${m.id}-t2`,
          result: m.winnerTeamNumber === 2 ? GameResult.WIN : GameResult.LOSE,
          bans: [],
          members: [
            makeMember(`g${idx}-p3`, "p3", { timeSpentDead: 140, draftOrder: 9 }),
            makeMember(`g${idx}-p4`, "p4", { timeSpentDead: 130, draftOrder: 15 }),
            makeMember(`g${idx}-p6`, "p6", { timeSpentDead: 120, draftOrder: 16 }),
          ],
        },
      ],
    }));

    const overview = buildPlayerOverview({
      targetPlayer: alice,
      players: sixPlayers,
      matches,
      games,
    });

    // Draft order: 2 early picks (g1 WIN, g2 LOSE) -> 50%; 3 late picks (g3, g4, g5 LOSE) -> 0%
    expect(overview.insights.draftOrder).not.toBeNull();
    expect(overview.insights.draftOrder?.early).toMatchObject({ totalGames: 2, wins: 1, winRate: 50 });
    expect(overview.insights.draftOrder?.late).toMatchObject({ totalGames: 3, wins: 0, winRate: 0 });

    // Tough opponents: Carol, Dave, Frank beat Alice 4 out of 5 times (Alice winRate = 20%)
    expect(overview.insights.toughOpponents).toHaveLength(3);
    expect(overview.insights.toughOpponents[0].winRate).toBe(20);

    // Style tags: SURVIVOR + ALL_ROUNDER should be derived
    const tagKeys = overview.styleTags.map((t) => t.key);
    expect(tagKeys).toContain("SURVIVOR");
    expect(tagKeys).toContain("ALL_ROUNDER");
  });

  it("resolves scrim tier and next tier gap correctly", () => {
    expect(resolveScrimTierByScore(50).key).toBe("challenger");
    expect(resolveNextScrimTier(50)).toBeNull();
    expect(resolveScrimTierByScore(45.5).key).toBe("diamond");
    expect(resolveNextScrimTier(45.5)).toEqual({ label: "챌린저", pointsNeeded: 3.5 });
  });
});
