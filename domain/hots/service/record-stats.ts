import { mean, round } from "es-toolkit";
import { GameResult } from "@/domain/hots/models";

/** 승률 통계 기본 타입 */
export interface WinRateStats {
  readonly totalGames: number;
  readonly wins: number;
  readonly losses: number;
  readonly draws: number;
  /** 0 ~ 100, 무승부는 0.5승. 기록이 없으면 null */
  readonly winRate: number | null;
}

/** 기록이 없는 선수·조합을 예상 승률이나 시너지 계산에 넣을 때 쓰는 중립값 */
export const NEUTRAL_WIN_RATE = 50;

export type ResultCounts = {
  wins: number;
  losses: number;
  draws: number;
};

export function createResultCounts(): ResultCounts {
  return { wins: 0, losses: 0, draws: 0 };
}

export function updateCountsByResult(counts: ResultCounts, result: GameResult) {
  if (result === GameResult.WIN) {
    counts.wins += 1;
  } else if (result === GameResult.LOSE) {
    counts.losses += 1;
  } else {
    counts.draws += 1;
  }
}

export function calculateTotalGames(counts: ResultCounts) {
  return counts.wins + counts.losses + counts.draws;
}

export function buildWinRateStatsFromCounts(counts: ResultCounts): WinRateStats {
  return {
    totalGames: calculateTotalGames(counts),
    wins: counts.wins,
    losses: counts.losses,
    draws: counts.draws,
    winRate: calculateWinRate(counts),
  };
}

/** 무승부를 0.5승으로 센 승률(0 ~ 100). 기록이 없으면 null */
export function calculateWinRate(counts: ResultCounts): number | null {
  const total = calculateTotalGames(counts);
  if (total === 0) return null;
  return round(((counts.wins + counts.draws / 2) / total) * 100, 2);
}

/**
 * 총 킬관여 ÷ 총 데스. 킬관여에는 본인 킬이 이미 포함되어 있어 킬을 따로 더하지 않는다.
 * 데스가 0이면 1로 나누고, 기록이 없으면 null
 */
export function calculateKda(totals: {
  readonly games: number;
  readonly takedowns: number;
  readonly deaths: number;
}): number | null {
  if (totals.games === 0) return null;
  return round(totals.takedowns / Math.max(totals.deaths, 1), 2);
}

/** 맞대결 우열(0 ~ 100). 무승부를 빼고 비교하며, 승부가 난 적이 없으면 호각(50) */
export function calculateHeadToHeadRate(wins: number, losses: number): number {
  const decisions = wins + losses;
  return decisions === 0 ? NEUTRAL_WIN_RATE : round((wins / decisions) * 100, 1);
}

/** 기록이 있는 승률만 평균낸다. 모두 기록이 없으면 null */
export function averageWinRate(rates: ReadonlyArray<number | null>): number | null {
  const recorded = rates.filter((rate) => rate !== null);
  return recorded.length === 0 ? null : round(mean(recorded), 1);
}

/** 내림차순 비교. 기록이 없는 값(null)은 항상 뒤로 보낸다 */
export function compareRateDesc(left: number | null, right: number | null): number {
  if (left === null || right === null) return Number(left === null) - Number(right === null);
  return right - left;
}

/** 오름차순 비교. 기록이 없는 값(null)은 항상 뒤로 보낸다 */
export function compareRateAsc(left: number | null, right: number | null): number {
  if (left === null || right === null) return Number(left === null) - Number(right === null);
  return left - right;
}

export type ResultStreak = {
  result: GameResult | null;
  count: number;
};

export function createResultStreak(): ResultStreak {
  return { result: null, count: 0 };
}

/** 시간순으로 결과를 넣으면 마지막 결과의 연속 횟수를 유지한다 */
export function updateStreakByResult(streak: ResultStreak, result: GameResult) {
  if (streak.result === result) {
    streak.count += 1;
  } else {
    streak.result = result;
    streak.count = 1;
  }
}
