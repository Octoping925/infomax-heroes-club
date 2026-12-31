import { NEUTRAL_WIN_RATE, calculateHeadToHeadRate } from "@/domain/hots/service/record-stats";
import type { TeamingPairStatResponse, TeamingPlayerProfileResponse, TeamingWindowStats } from "@/app/api/stats/types";
import { HeroRole, HeroRoleLabelMap, type MatchType } from "@/domain/hots/models";
import { calculateMatchupWinProbability, type WinProbabilityResult } from "@/domain/hots/utils/win-probability";
import { chooseCombinations } from "@/utils/combination";
import { meanBy, round, shuffle, uniq } from "es-toolkit";

export const ROLE_ORDER: readonly HeroRole[] = Object.values(HeroRole);

export const ROLE_SHORT_LABEL: Record<HeroRole, string> = {
  TANKER: "탱",
  OFFLANER: "투",
  MAIN_DEALER: "메딜",
  SUB_DEALER: "서딜",
  HEALER: "힐",
};

export interface TeamDuplicatePair {
  readonly team: "A" | "B";
  readonly playerANickname: string;
  readonly playerBNickname: string;
  readonly recentSameTeamMatches: number;
}

export interface TeamDuoHighlight {
  readonly team: "A" | "B";
  readonly playerANickname: string;
  readonly playerBNickname: string;
  readonly winRate: number;
  readonly matches: number;
}

export interface TeamSplitInsights {
  readonly probability: WinProbabilityResult;
  readonly missingRolesA: ReadonlyArray<HeroRole>;
  readonly missingRolesB: ReadonlyArray<HeroRole>;
  readonly roleCountsA: ReadonlyMap<HeroRole, number>;
  readonly roleCountsB: ReadonlyMap<HeroRole, number>;
  readonly recentDuplicatePairs: ReadonlyArray<TeamDuplicatePair>;
  readonly hotDuos: ReadonlyArray<TeamDuoHighlight>;
  readonly jinxDuos: ReadonlyArray<TeamDuoHighlight>;
  readonly rivalryCount: number;
}

export interface TeamComposerConstraints {
  readonly pinnedA: ReadonlyArray<string>;
  readonly pinnedB: ReadonlyArray<string>;
  readonly togetherPairs: ReadonlyArray<readonly [string, string]>;
  readonly apartPairs: ReadonlyArray<readonly [string, string]>;
}

export const EMPTY_TEAM_CONSTRAINTS: TeamComposerConstraints = {
  pinnedA: [],
  pinnedB: [],
  togetherPairs: [],
  apartPairs: [],
};

export interface TeamRecommendation {
  readonly id: string;
  readonly strategyLabel: string;
  readonly strategySummary: string;
  readonly teamA: ReadonlyArray<string>;
  readonly teamB: ReadonlyArray<string>;
  readonly insights: TeamSplitInsights;
}

type SplitEvaluation = {
  readonly teamA: string[];
  readonly teamB: string[];
  readonly pairPenalty: number;
  readonly rolePenalty: number;
  readonly healerPenalty: number;
  readonly probabilityGapPenalty: number;
  readonly insights: TeamSplitInsights;
};

type RecommendationStrategy = {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly weights: {
    readonly pair: number;
    readonly role: number;
    readonly healer: number;
    readonly probabilityGap: number;
  };
};

const RECOMMENDATION_STRATEGIES: readonly RecommendationStrategy[] = [
  {
    id: "balanced",
    label: "종합 균형 추천",
    summary: "예상 승률·포지션·동팀 신선도를 고르게 맞췄어요.",
    weights: { pair: 1.3, role: 1.4, healer: 1.3, probabilityGap: 1.5 },
  },
  {
    id: "fresh",
    label: "동팀 신선도 우선",
    summary: "최근에 같이 안 해본 조합을 최우선으로 묶었어요.",
    weights: { pair: 2.3, role: 1.2, healer: 1.0, probabilityGap: 0.7 },
  },
  {
    id: "winrate",
    label: "예상 승률 50:50 우선",
    summary: "매치업 프리뷰 공식 기준 승률 격차를 최소화했어요.",
    weights: { pair: 0.5, role: 1.1, healer: 1.1, probabilityGap: 2.8 },
  },
];

export function toPairKey(playerAId: string, playerBId: string): string {
  return playerAId < playerBId ? `${playerAId}|${playerBId}` : `${playerBId}|${playerAId}`;
}

export function normalizeCandidateIds(
  candidateIds: ReadonlyArray<string> | null,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): string[] {
  if (!candidateIds || candidateIds.length === 0) {
    return [];
  }
  return uniq(candidateIds.filter((playerId) => playerById.has(playerId)));
}

export function emptyWindowStats(): TeamingWindowStats {
  return {
    encounterMatches: 0,
    sameTeamMatches: 0,
    sameTeamRate: 0,
    sameTeamWins: 0,
    sameTeamLosses: 0,
    sameTeamDraws: 0,
    sameTeamWinRate: null,
  };
}

export function getPlayerTrendWinRate(player: TeamingPlayerProfileResponse): number {
  const recentWinRate = player.recentGames >= 2 ? player.recentWinRate : null;
  return recentWinRate ?? player.allTimeWinRate ?? NEUTRAL_WIN_RATE;
}

export function swapPlayersBetweenTeams(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  playerIdA: string,
  playerIdB: string,
): { teamA: string[]; teamB: string[] } {
  const indexA = teamA.indexOf(playerIdA);
  const indexB = teamB.indexOf(playerIdB);
  if (indexA === -1 || indexB === -1) {
    return { teamA: [...teamA], teamB: [...teamB] };
  }

  const nextA = [...teamA];
  const nextB = [...teamB];
  nextA[indexA] = playerIdB;
  nextB[indexB] = playerIdA;
  return { teamA: nextA, teamB: nextB };
}

export function calculateTeamSplitInsights(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  matchType: MatchType,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
): TeamSplitInsights {
  const teamAInputs = buildTeamWinProbabilityInputs(teamA, matchType, playerById, pairByKey);
  const teamBInputs = buildTeamWinProbabilityInputs(teamB, matchType, playerById, pairByKey);
  const { headToHeadEdge, rivalryCount } = computeCrossTeamMetrics(teamA, teamB, pairByKey);

  const probability = calculateMatchupWinProbability({
    teamA: teamAInputs,
    teamB: teamBInputs,
    headToHeadEdge,
    matchType,
  });

  const roleCountsA = countPrimaryRoles(teamA, playerById);
  const roleCountsB = countPrimaryRoles(teamB, playerById);
  const missingRolesA = ROLE_ORDER.filter((role) => (roleCountsA.get(role) ?? 0) === 0);
  const missingRolesB = ROLE_ORDER.filter((role) => (roleCountsB.get(role) ?? 0) === 0);

  const recentDuplicatePairs: TeamDuplicatePair[] = [
    ...collectRecentDuplicatePairs("A", teamA, playerById, pairByKey),
    ...collectRecentDuplicatePairs("B", teamB, playerById, pairByKey),
  ].toSorted((a, b) => b.recentSameTeamMatches - a.recentSameTeamMatches);

  const { hotDuos, jinxDuos } = collectTeamDuoHighlights(teamA, teamB, playerById, pairByKey);

  return {
    probability,
    missingRolesA,
    missingRolesB,
    roleCountsA,
    roleCountsB,
    recentDuplicatePairs,
    hotDuos,
    jinxDuos,
    rivalryCount,
  };
}

export function sanitizeTeamConstraints(
  candidateIds: ReadonlyArray<string>,
  constraints: TeamComposerConstraints,
): TeamComposerConstraints {
  const valid = new Set(candidateIds);
  const pinnedA = uniq(constraints.pinnedA.filter((id) => valid.has(id)));
  const pinnedASet = new Set(pinnedA);
  const pinnedB = uniq(constraints.pinnedB.filter((id) => valid.has(id) && !pinnedASet.has(id)));
  const togetherPairs = constraints.togetherPairs.filter(([a, b]) => valid.has(a) && valid.has(b) && a !== b);
  const apartPairs = constraints.apartPairs.filter(([a, b]) => valid.has(a) && valid.has(b) && a !== b);
  return { pinnedA, pinnedB, togetherPairs, apartPairs };
}

export function validateTeamConstraints(
  candidateIds: ReadonlyArray<string>,
  constraints: TeamComposerConstraints,
): string | null {
  const teamSize = Math.floor(candidateIds.length / 2);
  if (constraints.pinnedA.length > teamSize) {
    return `A팀 고정 인원이 팀 정원(${teamSize}명)을 초과했어요.`;
  }
  if (constraints.pinnedB.length > teamSize) {
    return `B팀 고정 인원이 팀 정원(${teamSize}명)을 초과했어요.`;
  }
  const pinnedASet = new Set(constraints.pinnedA);
  const pinnedBSet = new Set(constraints.pinnedB);
  for (const [a, b] of constraints.togetherPairs) {
    if ((pinnedASet.has(a) && pinnedBSet.has(b)) || (pinnedBSet.has(a) && pinnedASet.has(b))) {
      return "같은 팀 묶기 조건과 A/B팀 고정 조건이 서로 충돌합니다.";
    }
  }
  for (const [a, b] of constraints.apartPairs) {
    if ((pinnedASet.has(a) && pinnedASet.has(b)) || (pinnedBSet.has(a) && pinnedBSet.has(b))) {
      return "다른 팀 분리 조건과 같은 팀 고정 조건이 서로 충돌합니다.";
    }
  }
  return null;
}

export function satisfiesTeamConstraints(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  constraints: TeamComposerConstraints,
): boolean {
  const setA = new Set(teamA);
  const setB = new Set(teamB);

  for (const id of constraints.pinnedA) {
    if (!setA.has(id)) return false;
  }
  for (const id of constraints.pinnedB) {
    if (!setB.has(id)) return false;
  }
  for (const [a, b] of constraints.togetherPairs) {
    const bothA = setA.has(a) && setA.has(b);
    const bothB = setB.has(a) && setB.has(b);
    if (!bothA && !bothB) return false;
  }
  for (const [a, b] of constraints.apartPairs) {
    const bothA = setA.has(a) && setA.has(b);
    const bothB = setB.has(a) && setB.has(b);
    if (bothA || bothB) return false;
  }
  return true;
}

export function buildTeamRecommendations(
  candidateIds: ReadonlyArray<string>,
  matchType: MatchType,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
  rawConstraints: TeamComposerConstraints = EMPTY_TEAM_CONSTRAINTS,
): TeamRecommendation[] {
  const knownCandidates = candidateIds.filter((playerId) => playerById.has(playerId));
  if (knownCandidates.length < 4 || knownCandidates.length % 2 !== 0) {
    return [];
  }

  const constraints = sanitizeTeamConstraints(knownCandidates, rawConstraints);
  const hasSidePin = constraints.pinnedA.length > 0 || constraints.pinnedB.length > 0;
  const candidateSplits = buildTeamSplits(knownCandidates, hasSidePin).filter((split) =>
    satisfiesTeamConstraints(split.teamA, split.teamB, constraints),
  );
  if (candidateSplits.length === 0) {
    return [];
  }

  const evaluated: SplitEvaluation[] = candidateSplits.map((split) => {
    const insights = calculateTeamSplitInsights(split.teamA, split.teamB, matchType, playerById, pairByKey);
    const pairPenalty = getTeamPairPenalty(split.teamA, pairByKey) + getTeamPairPenalty(split.teamB, pairByKey);
    const rolePenalty =
      getRoleBalancePenalty(split.teamA, playerById) +
      getRoleBalancePenalty(split.teamB, playerById) +
      getCrossTeamRoleGapPenalty(split.teamA, split.teamB, playerById);
    const healerPenalty =
      getHealerConcentrationPenalty(split.teamA, playerById) + getHealerConcentrationPenalty(split.teamB, playerById);
    const probabilityGapPenalty = Math.abs(insights.probability.teamA - 50) / 5;

    return {
      teamA: split.teamA,
      teamB: split.teamB,
      pairPenalty,
      rolePenalty,
      healerPenalty,
      probabilityGapPenalty,
      insights,
    };
  });

  const usedSplitKeys = new Set<string>();
  const recommendations: TeamRecommendation[] = [];

  for (const strategy of RECOMMENDATION_STRATEGIES) {
    const ranked = evaluated
      .map((item) => ({
        item,
        score:
          item.pairPenalty * strategy.weights.pair +
          item.rolePenalty * strategy.weights.role +
          item.healerPenalty * strategy.weights.healer +
          item.probabilityGapPenalty * strategy.weights.probabilityGap,
      }))
      .toSorted((a, b) => a.score - b.score);

    const picked = ranked.find((entry) => !usedSplitKeys.has(toSplitKey(entry.item.teamA, entry.item.teamB)));
    const selected = picked?.item ?? ranked[0]?.item;
    if (!selected) continue;

    usedSplitKeys.add(toSplitKey(selected.teamA, selected.teamB));
    recommendations.push({
      id: strategy.id,
      strategyLabel: strategy.label,
      strategySummary: strategy.summary,
      teamA: selected.teamA,
      teamB: selected.teamB,
      insights: selected.insights,
    });
  }

  return recommendations;
}

export function formatTeamCompositionShareText(input: {
  readonly matchType: MatchType;
  readonly teamA: ReadonlyArray<string>;
  readonly teamB: ReadonlyArray<string>;
  readonly probability: WinProbabilityResult;
  readonly playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>;
}): string {
  const typeLabel = input.matchType === "LUNCH" ? "점심 내전" : "저녁 내전";
  const formatTeam = (ids: ReadonlyArray<string>) =>
    ids
      .map((id) => {
        const player = input.playerById.get(id);
        if (!player) return "알 수 없음";
        const role = player.primaryRole ? `(${ROLE_SHORT_LABEL[player.primaryRole]})` : "";
        return `${player.playerNickname}${role}`;
      })
      .join(", ");

  return [
    `[${typeLabel} 팀 편성] 예상 승률 A ${input.probability.teamA.toFixed(1)}% vs B ${input.probability.teamB.toFixed(1)}%`,
    `- A팀: ${formatTeam(input.teamA)}`,
    `- B팀: ${formatTeam(input.teamB)}`,
  ].join("\n");
}

export function buildMatchupHref(
  teamAIds: ReadonlyArray<string>,
  teamBIds: ReadonlyArray<string>,
  matchType: MatchType,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): string {
  const teamANicknames = teamAIds
    .map((id) => playerById.get(id)?.playerNickname)
    .filter((nickname): nickname is string => Boolean(nickname));
  const teamBNicknames = teamBIds
    .map((id) => playerById.get(id)?.playerNickname)
    .filter((nickname): nickname is string => Boolean(nickname));

  const params = new URLSearchParams();
  if (teamANicknames.length > 0) params.set("a", teamANicknames.join(","));
  if (teamBNicknames.length > 0) params.set("b", teamBNicknames.join(","));
  params.set("type", matchType);
  return `/matchup?${params.toString()}`;
}

export function formatRoleLabel(role: HeroRole | null): string {
  return role ? HeroRoleLabelMap[role] : "-";
}

function buildTeamWinProbabilityInputs(
  team: ReadonlyArray<string>,
  matchType: MatchType,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
) {
  const players = team
    .map((id) => playerById.get(id))
    .filter((player): player is TeamingPlayerProfileResponse => Boolean(player));

  if (players.length === 0) {
    return {
      averageRecentWinRate: 50,
      averageOverallWinRate: 50,
      averageMatchTypeWinRate: 50,
      averageSynergyWinRate: null,
    };
  }

  const averageRecentWinRate = round(
    meanBy(players, (p) => p.recentWinRate ?? p.allTimeWinRate ?? NEUTRAL_WIN_RATE),
    1,
  );
  const averageOverallWinRate = round(
    meanBy(players, (p) => p.allTimeWinRate ?? NEUTRAL_WIN_RATE),
    1,
  );
  const averageMatchTypeWinRate = round(
    meanBy(
      players,
      (p) => (matchType === "LUNCH" ? p.lunchWinRate : p.dinnerWinRate) ?? p.allTimeWinRate ?? NEUTRAL_WIN_RATE,
    ),
    1,
  );

  const synergyRates: number[] = [];
  for (let i = 0; i < team.length; i += 1) {
    for (let j = i + 1; j < team.length; j += 1) {
      const pair = pairByKey.get(toPairKey(team[i], team[j]));
      if (pair && pair.allTime.sameTeamMatches >= 2) {
        synergyRates.push(pair.allTime.sameTeamWinRate ?? NEUTRAL_WIN_RATE);
      }
    }
  }

  const averageSynergyWinRate =
    synergyRates.length > 0
      ? round(
          meanBy(synergyRates, (v) => v),
          1,
        )
      : null;

  return {
    averageRecentWinRate,
    averageOverallWinRate,
    averageMatchTypeWinRate,
    averageSynergyWinRate,
  };
}

function computeCrossTeamMetrics(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
): { headToHeadEdge: number; rivalryCount: number } {
  const qualifiedRates: number[] = [];
  let rivalryCount = 0;

  for (const idA of teamA) {
    for (const idB of teamB) {
      const pair = pairByKey.get(toPairKey(idA, idB));
      if (!pair || pair.headToHead.matches === 0) continue;

      if (pair.headToHead.matches >= 3) {
        rivalryCount += 1;
      }
      if (pair.headToHead.matches >= 2) {
        const aWins = pair.playerAId === idA ? pair.headToHead.playerAWins : pair.headToHead.playerBWins;
        const bWins = pair.headToHead.playerAWins + pair.headToHead.playerBWins - aWins;
        const winRate = calculateHeadToHeadRate(aWins, bWins);
        qualifiedRates.push(winRate);
      }
    }
  }

  const headToHeadEdge = qualifiedRates.length > 0 ? round(meanBy(qualifiedRates, (rate) => rate - 50) * 2, 1) : 0;

  return { headToHeadEdge, rivalryCount };
}

function collectRecentDuplicatePairs(
  teamLabel: "A" | "B",
  team: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
): TeamDuplicatePair[] {
  const duplicates: TeamDuplicatePair[] = [];
  for (let i = 0; i < team.length; i += 1) {
    for (let j = i + 1; j < team.length; j += 1) {
      const pair = pairByKey.get(toPairKey(team[i], team[j]));
      if (!pair || pair.recent6.sameTeamMatches <= 0) continue;

      duplicates.push({
        team: teamLabel,
        playerANickname: playerById.get(team[i])?.playerNickname ?? team[i],
        playerBNickname: playerById.get(team[j])?.playerNickname ?? team[j],
        recentSameTeamMatches: pair.recent6.sameTeamMatches,
      });
    }
  }
  return duplicates;
}

function collectTeamDuoHighlights(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
): { hotDuos: TeamDuoHighlight[]; jinxDuos: TeamDuoHighlight[] } {
  const hotDuos: TeamDuoHighlight[] = [];
  const jinxDuos: TeamDuoHighlight[] = [];

  const scan = (teamLabel: "A" | "B", team: ReadonlyArray<string>) => {
    for (let i = 0; i < team.length; i += 1) {
      for (let j = i + 1; j < team.length; j += 1) {
        const pair = pairByKey.get(toPairKey(team[i], team[j]));
        if (!pair || pair.allTime.sameTeamMatches < 3) continue;
        const winRate = pair.allTime.sameTeamWinRate ?? NEUTRAL_WIN_RATE;

        const highlight: TeamDuoHighlight = {
          team: teamLabel,
          playerANickname: playerById.get(team[i])?.playerNickname ?? team[i],
          playerBNickname: playerById.get(team[j])?.playerNickname ?? team[j],
          winRate,
          matches: pair.allTime.sameTeamMatches,
        };

        if (winRate >= 58) {
          hotDuos.push(highlight);
        } else if (winRate <= 42) {
          jinxDuos.push(highlight);
        }
      }
    }
  };

  scan("A", teamA);
  scan("B", teamB);

  return {
    hotDuos: hotDuos.toSorted((a, b) => b.winRate - a.winRate || b.matches - a.matches),
    jinxDuos: jinxDuos.toSorted((a, b) => a.winRate - b.winRate || b.matches - a.matches),
  };
}

function getTeamPairPenalty(
  team: ReadonlyArray<string>,
  pairByKey: ReadonlyMap<string, TeamingPairStatResponse>,
): number {
  let totalPenalty = 0;
  let pairCount = 0;

  for (let i = 0; i < team.length; i += 1) {
    for (let j = i + 1; j < team.length; j += 1) {
      const pair = pairByKey.get(toPairKey(team[i], team[j]));
      if (!pair) continue;

      const allRate = pair.allTime.sameTeamRate / 100;
      const recentRate = pair.recent6.sameTeamRate / 100;
      const allCountScore = Math.min(pair.allTime.sameTeamMatches / 8, 1);
      const recentCountScore = Math.min(pair.recent6.sameTeamMatches / 2, 1);
      totalPenalty += allRate * 0.8 + recentRate * 1.3 + allCountScore * 0.6 + recentCountScore * 0.8;
      pairCount += 1;
    }
  }

  if (pairCount === 0) return 0;
  return totalPenalty / pairCount;
}

function getRoleBalancePenalty(
  team: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): number {
  const roleCounts = countPrimaryRoles(team, playerById);

  let penalty = 0;
  for (const role of ROLE_ORDER) {
    const count = roleCounts.get(role) ?? 0;
    if (count <= 1) continue;

    const overflow = count - 1;
    const weight = role === "HEALER" ? 1.8 : role === "TANKER" ? 1.2 : 0.8;
    penalty += overflow * weight;
  }

  return penalty;
}

function getCrossTeamRoleGapPenalty(
  teamA: ReadonlyArray<string>,
  teamB: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): number {
  const roleCountsA = countPrimaryRoles(teamA, playerById);
  const roleCountsB = countPrimaryRoles(teamB, playerById);

  let penalty = 0;
  for (const role of ROLE_ORDER) {
    const diff = Math.abs((roleCountsA.get(role) ?? 0) - (roleCountsB.get(role) ?? 0));
    const weight = role === "HEALER" ? 1.4 : role === "TANKER" ? 1.1 : 0.7;
    penalty += diff * weight;
  }

  return penalty;
}

function getHealerConcentrationPenalty(
  team: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): number {
  const healers = team
    .map((playerId) => playerById.get(playerId))
    .filter((player): player is TeamingPlayerProfileResponse => player?.primaryRole === "HEALER");

  if (healers.length <= 1) return healers.length === 0 ? 1.5 : 0;

  const inflexibleHealers = healers.filter((healer) => healer.flexibility <= 1).length;
  return (healers.length - 1) * 2.2 + inflexibleHealers * 1.8;
}

function countPrimaryRoles(
  team: ReadonlyArray<string>,
  playerById: ReadonlyMap<string, TeamingPlayerProfileResponse>,
): Map<HeroRole, number> {
  const counts = new Map<HeroRole, number>();
  for (const playerId of team) {
    const role = playerById.get(playerId)?.primaryRole;
    if (!role) continue;
    counts.set(role, (counts.get(role) ?? 0) + 1);
  }
  return counts;
}

function buildTeamSplits(
  playerIds: ReadonlyArray<string>,
  includeMirrors = false,
): Array<{ teamA: string[]; teamB: string[] }> {
  const teamSize = playerIds.length / 2;
  const [fixed, ...rest] = playerIds;

  if (playerIds.length <= 14) {
    const combinations = chooseCombinations(rest, teamSize - 1);
    const baseSplits = combinations.map((combination) => {
      const teamA = [fixed, ...combination];
      const teamASet = new Set(teamA);
      const teamB = playerIds.filter((playerId) => !teamASet.has(playerId));
      return { teamA, teamB };
    });
    if (!includeMirrors) return baseSplits;
    return baseSplits.flatMap((split) => [split, { teamA: split.teamB, teamB: split.teamA }]);
  }

  const splits: Array<{ teamA: string[]; teamB: string[] }> = [];
  const seen = new Set<string>();
  const maxSample = 4000;

  for (let attempt = 0; attempt < maxSample; attempt += 1) {
    const shuffled = shuffle(rest);
    const teamA = [fixed, ...shuffled.slice(0, teamSize - 1)].toSorted();
    const teamAKey = teamA.join("|");
    if (seen.has(teamAKey)) continue;

    seen.add(teamAKey);
    const teamASet = new Set(teamA);
    const teamB = playerIds.filter((playerId) => !teamASet.has(playerId));
    splits.push({ teamA, teamB });
    if (includeMirrors) {
      splits.push({ teamA: teamB, teamB: teamA });
    }
  }

  return splits;
}

function toSplitKey(teamA: ReadonlyArray<string>, teamB: ReadonlyArray<string>): string {
  return `${[...teamA].toSorted().join("|")}__${[...teamB].toSorted().join("|")}`;
}
