import type { MatchType } from "@/domain/hots/models";
import { round } from "es-toolkit";

export interface TeamWinProbabilityInputs {
  readonly averageRecentWinRate: number;
  readonly averageOverallWinRate: number;
  readonly averageMatchTypeWinRate: number;
  readonly averageSynergyWinRate: number | null;
}

export interface WinProbabilityFactor {
  readonly label: string;
  readonly teamAEdge: number;
}

export interface WinProbabilityResult {
  readonly teamA: number;
  readonly teamB: number;
  readonly factors: ReadonlyArray<WinProbabilityFactor>;
}

/**
 * 매치업 프리뷰 · 팀 편성 도우미 · 관리자 밸런서 공용 예상 승률 계산 공식.
 * 최근 폼(35%) + 통산 승률(25%) + 팀 시너지(15%) + 맞대결 상성(15%) + 점심/저녁(10%)
 */
export function calculateMatchupWinProbability(input: {
  readonly teamA: TeamWinProbabilityInputs;
  readonly teamB: TeamWinProbabilityInputs;
  readonly headToHeadEdge: number;
  readonly matchType: MatchType;
}): WinProbabilityResult {
  const recentFormEdge = round(input.teamA.averageRecentWinRate - input.teamB.averageRecentWinRate, 1);
  const overallEdge = round(input.teamA.averageOverallWinRate - input.teamB.averageOverallWinRate, 1);
  const matchTypeEdge = round(input.teamA.averageMatchTypeWinRate - input.teamB.averageMatchTypeWinRate, 1);
  const synergyEdge =
    input.teamA.averageSynergyWinRate !== null && input.teamB.averageSynergyWinRate !== null
      ? round(input.teamA.averageSynergyWinRate - input.teamB.averageSynergyWinRate, 1)
      : 0;

  // Weighted composite edge in percentage points (-50 ~ +50), scaled smoothly to 20% ~ 80%
  const compositeEdge =
    recentFormEdge * 0.35 + overallEdge * 0.25 + synergyEdge * 0.15 + input.headToHeadEdge * 0.15 + matchTypeEdge * 0.1;

  const rawTeamA = 50 + compositeEdge * 0.55;
  const teamA = round(Math.max(20, Math.min(80, rawTeamA)), 1);
  const teamB = round(100 - teamA, 1);

  const typeLabel = input.matchType === "LUNCH" ? "점심 내전" : "저녁 내전";

  const factors: WinProbabilityFactor[] = [
    { label: "최근 폼", teamAEdge: recentFormEdge },
    { label: "통산 승률", teamAEdge: overallEdge },
    { label: "맞대결 상성", teamAEdge: input.headToHeadEdge },
    { label: typeLabel, teamAEdge: matchTypeEdge },
  ];

  if (input.teamA.averageSynergyWinRate !== null && input.teamB.averageSynergyWinRate !== null) {
    factors.push({ label: "팀 시너지", teamAEdge: synergyEdge });
  }

  return {
    teamA,
    teamB,
    factors,
  };
}
