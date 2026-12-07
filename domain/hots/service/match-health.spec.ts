import { describe, expect, it } from "vitest";
import { findMatchIssues, type MatchHealthRow } from "./match-health";

function member(overrides: Partial<MatchHealthRow["games"][number]["teams"][number]["members"][number]> = {}) {
  return { playerId: "p1", heroDamage: 30000, siegeDamage: 50000, talentCount: 7, ...overrides };
}

function healthyMatch(): MatchHealthRow {
  return {
    id: "m1",
    playedAt: new Date("2026-12-01T03:00:00.000Z"),
    youtubeUrl: "https://www.youtube.com/watch?v=abcDEF12345",
    games: [
      {
        gameNumber: 1,
        gameLength: 1200,
        teams: [
          { banCount: 3, members: [member({ playerId: "p1" })] },
          { banCount: 3, members: [member({ playerId: "p2" })] },
        ],
      },
    ],
  };
}

describe("findMatchIssues", () => {
  it("모든 항목이 채워진 내전은 이슈가 없다", () => {
    expect(findMatchIssues(healthyMatch(), new Map())).toEqual([]);
  });

  it("누락 항목을 종류별 건수로 모은다", () => {
    const match = healthyMatch();
    const broken: MatchHealthRow = {
      ...match,
      youtubeUrl: null,
      games: [
        {
          gameNumber: 1,
          gameLength: 0,
          teams: [
            { banCount: 0, members: [member({ heroDamage: 0, siegeDamage: 0, talentCount: 0 })] },
            { banCount: 0, members: [member({ playerId: "p2", talentCount: 0 })] },
          ],
        },
        match.games[0],
      ],
    };

    expect(findMatchIssues(broken, new Map())).toEqual([
      { kind: "NO_VIDEO", count: 1 },
      { kind: "MISSING_BANS", count: 1 },
      { kind: "MISSING_STATS", count: 1 },
      { kind: "MISSING_TALENTS", count: 2 },
      { kind: "ZERO_LENGTH", count: 1 },
    ]);
  });

  it("탈퇴일 이후 출전 기록은 플레이어 단위로 센다", () => {
    const withdrawn = new Map([["p1", new Date("2026-11-30T15:00:00.000Z")]]);
    expect(findMatchIssues(healthyMatch(), withdrawn)).toEqual([{ kind: "WITHDRAWN_PLAYER", count: 1 }]);
  });

  it("탈퇴일 이전 내전은 탈퇴 이슈가 아니다", () => {
    const withdrawn = new Map([["p1", new Date("2026-12-02T00:00:00.000Z")]]);
    expect(findMatchIssues(healthyMatch(), withdrawn)).toEqual([]);
  });
});
