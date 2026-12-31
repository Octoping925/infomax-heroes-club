import { describe, expect, it } from "vitest";
import { GameResult } from "@/domain/hots/models";
import {
  averageWinRate,
  buildWinRateStatsFromCounts,
  calculateHeadToHeadRate,
  calculateKda,
  calculateTotalGames,
  calculateWinRate,
  compareRateAsc,
  compareRateDesc,
  createResultCounts,
  createResultStreak,
  updateCountsByResult,
  updateStreakByResult,
} from "./record-stats";

describe("stats 집계 유틸", () => {
  it("createResultCounts는 0으로 초기화한다", () => {
    expect(createResultCounts()).toEqual({ wins: 0, losses: 0, draws: 0 });
  });

  it("updateCountsByResult는 결과별 카운트를 증가시킨다", () => {
    const counts = createResultCounts();
    updateCountsByResult(counts, GameResult.WIN);
    updateCountsByResult(counts, GameResult.LOSE);
    updateCountsByResult(counts, GameResult.DRAW);

    expect(counts).toEqual({ wins: 1, losses: 1, draws: 1 });
  });

  it("calculateTotalGames는 총 경기 수를 계산한다", () => {
    expect(calculateTotalGames({ wins: 2, losses: 3, draws: 1 })).toBe(6);
  });

  it("buildWinRateStatsFromCounts는 응답 스키마를 만든다", () => {
    expect(buildWinRateStatsFromCounts({ wins: 2, losses: 1, draws: 1 })).toEqual({
      totalGames: 4,
      wins: 2,
      losses: 1,
      draws: 1,
      winRate: 62.5,
    });
  });

  it("updateStreakByResult는 마지막 결과의 연속 횟수를 센다", () => {
    const streak = createResultStreak();
    for (const result of [GameResult.LOSE, GameResult.WIN, GameResult.WIN, GameResult.WIN]) {
      updateStreakByResult(streak, result);
    }
    expect(streak).toEqual({ result: GameResult.WIN, count: 3 });

    updateStreakByResult(streak, GameResult.DRAW);
    expect(streak).toEqual({ result: GameResult.DRAW, count: 1 });
  });

  it("승률은 무승부를 0.5승으로 세고, 기록이 없으면 null이다", () => {
    expect(calculateWinRate({ wins: 1, losses: 1, draws: 2 })).toBe(50);
    expect(calculateWinRate({ wins: 0, losses: 3, draws: 0 })).toBe(0);
    expect(calculateWinRate(createResultCounts())).toBeNull();
  });

  it("KDA는 여러 판의 총 킬관여를 총 데스로 나눈다", () => {
    // 판별 평균(10/1, 2/4)이면 5.25지만 총합 기준은 12/5
    expect(calculateKda({ games: 2, takedowns: 12, deaths: 5 })).toBe(2.4);
    expect(calculateKda({ games: 1, takedowns: 7, deaths: 0 })).toBe(7);
    expect(calculateKda({ games: 0, takedowns: 0, deaths: 0 })).toBeNull();
  });

  it("맞대결 우열은 승부가 난 적이 없으면 호각이다", () => {
    expect(calculateHeadToHeadRate(2, 1)).toBe(66.7);
    expect(calculateHeadToHeadRate(0, 2)).toBe(0);
    expect(calculateHeadToHeadRate(0, 0)).toBe(50);
  });

  it("평균과 정렬은 기록이 없는 승률을 0%로 취급하지 않는다", () => {
    expect(averageWinRate([60, null, 40])).toBe(50);
    expect(averageWinRate([null])).toBeNull();
    expect([null, 0, 70].toSorted(compareRateDesc)).toEqual([70, 0, null]);
    expect([null, 70, 0].toSorted(compareRateAsc)).toEqual([0, 70, null]);
  });
});
