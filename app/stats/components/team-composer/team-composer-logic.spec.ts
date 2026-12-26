import { describe, expect, it } from "vitest";
import type { TeamingPairStatResponse, TeamingPlayerProfileResponse } from "@/app/api/stats/types";
import {
  buildTeamRecommendations,
  calculateTeamSplitInsights,
  emptyWindowStats,
  formatTeamCompositionShareText,
  swapPlayersBetweenTeams,
  toPairKey,
  validateTeamConstraints,
} from "./team-composer-logic";

function createPlayer(
  id: string,
  nickname: string,
  overrides: Partial<TeamingPlayerProfileResponse> = {},
): TeamingPlayerProfileResponse {
  return {
    playerId: id,
    playerName: `김${nickname}`,
    playerNickname: nickname,
    withdrawnAt: null,
    totalMatches: 10,
    allTimeWinRate: 50,
    recentWinRate: 50,
    recentGames: 6,
    lunchWinRate: 50,
    lunchMatches: 5,
    dinnerWinRate: 50,
    dinnerMatches: 5,
    primaryRole: "MAIN_DEALER",
    flexibility: 2,
    roleStats: [],
    ...overrides,
  };
}

describe("team-composer-logic", () => {
  it("swaps two players cleanly across teams", () => {
    const swapped = swapPlayersBetweenTeams(["p1", "p2"], ["p3", "p4"], "p2", "p3");
    expect(swapped.teamA).toEqual(["p1", "p3"]);
    expect(swapped.teamB).toEqual(["p2", "p4"]);
  });

  it("computes win probability, role coverage, duplicates, and highlights", () => {
    const players = [
      createPlayer("p1", "alpha", { primaryRole: "TANKER", recentWinRate: 70, allTimeWinRate: 65, lunchWinRate: 70 }),
      createPlayer("p2", "beta", { primaryRole: "HEALER", recentWinRate: 65, allTimeWinRate: 60, lunchWinRate: 65 }),
      createPlayer("p3", "gamma", { primaryRole: "TANKER", recentWinRate: 35, allTimeWinRate: 40, lunchWinRate: 35 }),
      createPlayer("p4", "delta", {
        primaryRole: "MAIN_DEALER",
        recentWinRate: 40,
        allTimeWinRate: 45,
        lunchWinRate: 40,
      }),
    ];
    const playerById = new Map(players.map((p) => [p.playerId, p]));

    const pairAB: TeamingPairStatResponse = {
      playerAId: "p1",
      playerBId: "p2",
      allTime: {
        encounterMatches: 6,
        sameTeamMatches: 4,
        sameTeamRate: 66.7,
        sameTeamWins: 3,
        sameTeamLosses: 1,
        sameTeamDraws: 0,
        sameTeamWinRate: 75,
      },
      recent6: {
        encounterMatches: 2,
        sameTeamMatches: 2,
        sameTeamRate: 100,
        sameTeamWins: 2,
        sameTeamLosses: 0,
        sameTeamDraws: 0,
        sameTeamWinRate: 100,
      },
      headToHead: { matches: 2, playerAWins: 1, playerBWins: 1, draws: 0 },
    };

    const pairAC: TeamingPairStatResponse = {
      playerAId: "p1",
      playerBId: "p3",
      allTime: emptyWindowStats(),
      recent6: emptyWindowStats(),
      headToHead: { matches: 4, playerAWins: 3, playerBWins: 1, draws: 0 },
    };

    const pairByKey = new Map<string, TeamingPairStatResponse>([
      [toPairKey("p1", "p2"), pairAB],
      [toPairKey("p1", "p3"), pairAC],
    ]);

    const insights = calculateTeamSplitInsights(["p1", "p2"], ["p3", "p4"], "LUNCH", playerById, pairByKey);

    expect(insights.probability.teamA).toBeGreaterThan(55);
    expect(insights.probability.teamA + insights.probability.teamB).toBeCloseTo(100, 1);
    expect(insights.recentDuplicatePairs).toHaveLength(1);
    expect(insights.recentDuplicatePairs[0].playerANickname).toBe("alpha");
    expect(insights.hotDuos).toHaveLength(1);
    expect(insights.rivalryCount).toBe(1);
    expect(insights.missingRolesB).toContain("HEALER");
  });

  it("builds up to 3 distinct recommendations and formats share text with nicknames", () => {
    const players = [
      createPlayer("p1", "alpha", { primaryRole: "TANKER", recentWinRate: 70 }),
      createPlayer("p2", "beta", { primaryRole: "HEALER", recentWinRate: 40 }),
      createPlayer("p3", "gamma", { primaryRole: "TANKER", recentWinRate: 65 }),
      createPlayer("p4", "delta", { primaryRole: "HEALER", recentWinRate: 45 }),
      createPlayer("p5", "eps", { primaryRole: "MAIN_DEALER", recentWinRate: 60 }),
      createPlayer("p6", "zeta", { primaryRole: "OFFLANER", recentWinRate: 50 }),
    ];
    const playerById = new Map(players.map((p) => [p.playerId, p]));
    const recommendations = buildTeamRecommendations(
      players.map((p) => p.playerId),
      "LUNCH",
      playerById,
      new Map(),
    );

    expect(recommendations).toHaveLength(3);

    const shareText = formatTeamCompositionShareText({
      matchType: "LUNCH",
      teamA: recommendations[0].teamA,
      teamB: recommendations[0].teamB,
      probability: recommendations[0].insights.probability,
      playerById,
    });
    expect(shareText).toContain("[점심 내전 팀 편성]");
    expect(shareText).toContain("alpha(탱)");
  });

  it("enforces pin, together, and apart constraints across recommendations", () => {
    const players = [
      createPlayer("p1", "alpha", { primaryRole: "TANKER" }),
      createPlayer("p2", "beta", { primaryRole: "HEALER" }),
      createPlayer("p3", "gamma", { primaryRole: "TANKER" }),
      createPlayer("p4", "delta", { primaryRole: "HEALER" }),
      createPlayer("p5", "eps", { primaryRole: "MAIN_DEALER" }),
      createPlayer("p6", "zeta", { primaryRole: "OFFLANER" }),
    ];
    const playerById = new Map(players.map((p) => [p.playerId, p]));
    const recs = buildTeamRecommendations(
      players.map((p) => p.playerId),
      "LUNCH",
      playerById,
      new Map(),
      {
        pinnedA: ["p3"],
        pinnedB: ["p1"],
        togetherPairs: [["p1", "p2"]],
        apartPairs: [["p3", "p4"]],
      },
    );

    expect(recs.length).toBeGreaterThan(0);
    for (const rec of recs) {
      expect(rec.teamA).toContain("p3");
      expect(rec.teamB).toContain("p1");
      expect(rec.teamB).toContain("p2");
      expect(rec.teamB).toContain("p4");
    }

    expect(
      validateTeamConstraints(["p1", "p2", "p3", "p4"], {
        pinnedA: ["p1", "p2", "p3"],
        pinnedB: [],
        togetherPairs: [],
        apartPairs: [],
      }),
    ).toContain("초과");
  });
});
