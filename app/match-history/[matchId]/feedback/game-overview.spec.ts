import { describe, expect, it } from "vitest";
import type { MatchHistoryGame } from "@/domain/hots/types/match-contract";
import { buildGameOverview, formatCompactStat } from "./game-overview";

function makeMember(overrides: Partial<MatchHistoryGame["teams"][number]["members"][number]> = {}) {
  return {
    id: "m",
    player: { id: "p", name: "홍길동", nickname: "Hong" },
    position: "MAIN_DEALER",
    hero: "Jaina",
    talents: [],
    kills: 0,
    deaths: 0,
    takedowns: 0,
    heroDamage: 0,
    siegeDamage: 0,
    healingDone: 0,
    experienceContribution: 0,
    damageTaken: 0,
    timeCCdEnemyHeroes: 0,
    timeSpentDead: 0,
    mercCampCaptures: 0,
    watchTowerCaptures: 0,
    rank: 1,
    rankScore: 0,
    draftOrder: null,
    ...overrides,
  } as MatchHistoryGame["teams"][number]["members"][number];
}

describe("buildGameOverview", () => {
  it("양 팀 스탯을 합산하고 비율을 계산한다", () => {
    const game = {
      id: "g1",
      gameNumber: 1,
      gameLength: 1200,
      map: "SkyTemple",
      winnerTeamNumber: 1,
      hasFeedback: true,
      teams: [
        {
          id: "t1",
          teamNumber: 1,
          result: "WIN",
          teamLevel: 21,
          bans: [],
          members: [
            makeMember({
              kills: 6,
              deaths: 2,
              heroDamage: 60_000,
              siegeDamage: 80_000,
              healingDone: 0,
              experienceContribution: 12_000,
            }),
            makeMember({
              kills: 4,
              deaths: 1,
              heroDamage: 20_000,
              siegeDamage: 40_000,
              healingDone: 75_000,
              experienceContribution: 8_000,
            }),
          ],
        },
        {
          id: "t2",
          teamNumber: 2,
          result: "LOSE",
          teamLevel: 19,
          bans: [],
          members: [
            makeMember({
              kills: 3,
              deaths: 5,
              heroDamage: 40_000,
              siegeDamage: 60_000,
              healingDone: 25_000,
              experienceContribution: 10_000,
            }),
          ],
        },
      ],
    } as unknown as MatchHistoryGame;

    const overview = buildGameOverview(game);
    expect(overview.team1.kills).toBe(10);
    expect(overview.team1.teamLevel).toBe(21);
    expect(overview.team2.kills).toBe(3);

    const heroDmg = overview.metrics.find((m) => m.key === "heroDamage");
    expect(heroDmg).toMatchObject({
      team1Value: 80_000,
      team2Value: 40_000,
      team1Percent: 67,
      team2Percent: 33,
      formattedTeam1: "8만",
      formattedTeam2: "4만",
    });

    const healing = overview.metrics.find((m) => m.key === "healingDone");
    expect(healing).toMatchObject({
      team1Percent: 75,
      team2Percent: 25,
    });
  });

  it("양 팀 합계가 0이면 50:50 비율로 안전하게 처리한다", () => {
    const game = {
      id: "g2",
      gameNumber: 2,
      gameLength: 600,
      map: "CursedHollow",
      winnerTeamNumber: null,
      hasFeedback: false,
      teams: [],
    } as unknown as MatchHistoryGame;

    const overview = buildGameOverview(game);
    for (const metric of overview.metrics) {
      expect(metric.team1Percent).toBe(50);
      expect(metric.team2Percent).toBe(50);
    }
  });
});

describe("formatCompactStat", () => {
  it("1만 이상은 만 단위로 축약하고 미만은 쉼표 표기한다", () => {
    expect(formatCompactStat(9_850)).toBe("9,850");
    expect(formatCompactStat(40_000)).toBe("4만");
    expect(formatCompactStat(42_500)).toBe("4.25만");
    expect(formatCompactStat(124_600)).toBe("12.5만");
  });
});
