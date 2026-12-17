import { describe, expect, it } from "vitest";
import type { GameTimeline } from "@/domain/hots/types/game-timeline";
import {
  buildTimelineChartPoints,
  computeSymmetricMaxDiff,
  computeZeroSplitOffset,
  formatTimelineSeconds,
} from "./game-timeline-chart";

describe("game-timeline-chart", () => {
  const timeline: GameTimeline = {
    samples: [
      { seconds: 0, team1Level: 1, team2Level: 1, team1Xp: 0, team2Xp: 0 },
      { seconds: 120, team1Level: 4, team2Level: 3, team1Xp: 5_200, team2Xp: 4_000 },
      { seconds: 240, team1Level: 7, team2Level: 8, team1Xp: 11_000, team2Xp: 13_400 },
    ],
    kills: [
      { seconds: 90, killerTeam: 1, victimHero: "Ana" },
      { seconds: 180, killerTeam: 2, victimHero: "Jaina" },
      { seconds: 210, killerTeam: 2, victimHero: "Abathur" },
    ],
  };

  it("경험치·레벨 격차와 누적 킬 수를 시점별로 계산한다", () => {
    const points = buildTimelineChartPoints(timeline);
    expect(points).toEqual([
      {
        seconds: 0,
        timeLabel: "00:00",
        team1Level: 1,
        team2Level: 1,
        team1Xp: 0,
        team2Xp: 0,
        xpDiff: 0,
        levelDiff: 0,
        team1CumKills: 0,
        team2CumKills: 0,
      },
      {
        seconds: 120,
        timeLabel: "02:00",
        team1Level: 4,
        team2Level: 3,
        team1Xp: 5_200,
        team2Xp: 4_000,
        xpDiff: 1_200,
        levelDiff: 1,
        team1CumKills: 1,
        team2CumKills: 0,
      },
      {
        seconds: 240,
        timeLabel: "04:00",
        team1Level: 7,
        team2Level: 8,
        team1Xp: 11_000,
        team2Xp: 13_400,
        xpDiff: -2_400,
        levelDiff: -1,
        team1CumKills: 1,
        team2CumKills: 2,
      },
    ]);
  });

  it("대칭 Y축 최댓값과 0 기준 그라데이션 비율을 계산한다", () => {
    const points = buildTimelineChartPoints(timeline);
    expect(computeSymmetricMaxDiff(points)).toBe(3_000);
    expect(computeZeroSplitOffset(points)).toBeCloseTo(1_200 / (1_200 + 2_400));
  });

  it("초를 MM:SS 형식으로 포맷한다", () => {
    expect(formatTimelineSeconds(0)).toBe("00:00");
    expect(formatTimelineSeconds(65)).toBe("01:05");
    expect(formatTimelineSeconds(1234)).toBe("20:34");
  });
});
