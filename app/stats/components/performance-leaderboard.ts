import type { PlayerPerformanceMetrics, PlayerPerformanceRankingItem } from "@/app/api/stats/types";
import { commarize } from "@/utils/commarize";

export type LeaderboardCategoryId = "impact" | "combat" | "contribution" | "utility";

export type MetricId =
  | "opRank"
  | "mvpRate"
  | "mvpCount"
  | "aceRate"
  | "kda"
  | "killParticipation"
  | "kills"
  | "survivorDeaths"
  | "highestDeaths"
  | "deadTimeRatio"
  | "heroDamage"
  | "siegeDamage"
  | "healingDone"
  | "damageTaken"
  | "experience"
  | "ccTime"
  | "mercCamps"
  | "regenGlobes";

export interface LeaderboardMetricSpec {
  readonly id: MetricId;
  readonly category: LeaderboardCategoryId;
  readonly label: string;
  readonly description: string;
  readonly direction: "desc" | "asc";
  readonly supportsPerMinute?: boolean;
  readonly getValue: (metrics: PlayerPerformanceMetrics, perMinute: boolean) => number | null;
  readonly formatValue: (value: number, perMinute: boolean) => string;
  readonly barColorClass: string;
}

export const LEADERBOARD_CATEGORIES: ReadonlyArray<{ id: LeaderboardCategoryId; label: string }> = [
  { id: "impact", label: "종합 영향력" },
  { id: "combat", label: "전투 · 생존" },
  { id: "contribution", label: "딜 · 힐 · 탱 · 경험치" },
  { id: "utility", label: "운영 · 유틸" },
];

export const LEADERBOARD_METRICS: ReadonlyArray<LeaderboardMetricSpec> = [
  // 종합 영향력
  {
    id: "opRank",
    category: "impact",
    label: "평균 OP 순위",
    description: "포지션별 가중치로 매긴 경기 내 1~10위 평균 (낮을수록 높음)",
    direction: "asc",
    getValue: (m) => (m.totalGames > 0 && m.averageOpRank > 0 ? m.averageOpRank : null),
    formatValue: (v) => `${v.toFixed(2)}위`,
    barColorClass: "bg-amber-400/85",
  },
  {
    id: "mvpRate",
    category: "impact",
    label: "MVP 비율",
    description: "승리한 경기에서 팀 내 OP 1위를 기록한 비율",
    direction: "desc",
    getValue: (m) => m.mvpRate,
    formatValue: (v) => `${v.toFixed(1)}%`,
    barColorClass: "bg-cyan-400/85",
  },
  {
    id: "mvpCount",
    category: "impact",
    label: "MVP 누적 횟수",
    description: "승리 경기 팀 내 1위 누적 수상 횟수",
    direction: "desc",
    getValue: (m) => m.mvpCount,
    formatValue: (v) => `${v}회`,
    barColorClass: "bg-cyan-400/85",
  },
  {
    id: "aceRate",
    category: "impact",
    label: "ACE 비율",
    description: "패배한 경기에서 팀 내 OP 1위로 분전한 비율",
    direction: "desc",
    getValue: (m) => m.aceRate,
    formatValue: (v) => `${v.toFixed(1)}%`,
    barColorClass: "bg-purple-400/85",
  },
  // 전투 · 생존
  {
    id: "kda",
    category: "combat",
    label: "KDA",
    description: "총 테이크다운 ÷ 총 데스",
    direction: "desc",
    getValue: (m) => m.kda,
    formatValue: (v) => v.toFixed(2),
    barColorClass: "bg-cyan-400/85",
  },
  {
    id: "killParticipation",
    category: "combat",
    label: "킬 관여율",
    description: "팀 전체 킬 중 처치/도움에 관여한 비율",
    direction: "desc",
    getValue: (m) => m.killParticipation,
    formatValue: (v) => `${v.toFixed(1)}%`,
    barColorClass: "bg-emerald-400/85",
  },
  {
    id: "kills",
    category: "combat",
    label: "평균 킬",
    description: "경기당 평균 마무리 킬 수",
    direction: "desc",
    getValue: (m) => m.averageKills,
    formatValue: (v) => `${v.toFixed(2)}킬`,
    barColorClass: "bg-cyan-400/85",
  },
  {
    id: "survivorDeaths",
    category: "combat",
    label: "생존왕 (최소 데스)",
    description: "경기당 평균 데스 (적을수록 상위)",
    direction: "asc",
    getValue: (m) => m.averageDeaths,
    formatValue: (v) => `${v.toFixed(2)}데스`,
    barColorClass: "bg-emerald-400/85",
  },
  {
    id: "highestDeaths",
    category: "combat",
    label: "평균 데스 TOP",
    description: "경기당 평균 데스 (많을수록 상위)",
    direction: "desc",
    getValue: (m) => m.averageDeaths,
    formatValue: (v) => `${v.toFixed(2)}데스`,
    barColorClass: "bg-rose-400/85",
  },
  {
    id: "deadTimeRatio",
    category: "combat",
    label: "데드타임 비율↓",
    description: "전체 경기 시간 중 사망 대기 시간 비율 (낮을수록 상위)",
    direction: "asc",
    getValue: (m) => m.deadTimeRatio,
    formatValue: (v) => `${v.toFixed(1)}%`,
    barColorClass: "bg-emerald-400/85",
  },
  // 딜 · 힐 · 탱 · 경험치
  {
    id: "heroDamage",
    category: "contribution",
    label: "영웅 딜량",
    description: "적 영웅에게 가한 피해량",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.heroDamagePerMin : m.averageHeroDamage),
    formatValue: (v, pm) => (pm ? `${commarize(v)}/분` : commarize(v)),
    barColorClass: "bg-rose-400/85",
  },
  {
    id: "siegeDamage",
    category: "contribution",
    label: "공성 딜량",
    description: "돌격병·용병·구조물에 가한 피해량",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.siegeDamagePerMin : m.averageSiegeDamage),
    formatValue: (v, pm) => (pm ? `${commarize(v)}/분` : commarize(v)),
    barColorClass: "bg-amber-400/85",
  },
  {
    id: "healingDone",
    category: "contribution",
    label: "치유량",
    description: "아군에게 제공한 치유·보호막 총량",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.healingDonePerMin : m.averageHealingDone),
    formatValue: (v, pm) => (pm ? `${commarize(v)}/분` : commarize(v)),
    barColorClass: "bg-emerald-400/85",
  },
  {
    id: "damageTaken",
    category: "contribution",
    label: "받은 피해량",
    description: "전선에서 받아낸 피해량",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.damageTakenPerMin : m.averageDamageTaken),
    formatValue: (v, pm) => (pm ? `${commarize(v)}/분` : commarize(v)),
    barColorClass: "bg-sky-400/85",
  },
  {
    id: "experience",
    category: "contribution",
    label: "경험치 기여",
    description: "팀 레벨링을 위해 수급한 경험치량",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.experiencePerMin : m.averageExperienceContribution),
    formatValue: (v, pm) => (pm ? `${commarize(v)}/분` : commarize(v)),
    barColorClass: "bg-violet-400/85",
  },
  // 운영 · 유틸
  {
    id: "ccTime",
    category: "utility",
    label: "적 CC 시간",
    description: "적 영웅을 기절·속박·침묵 등으로 묶은 시간",
    direction: "desc",
    supportsPerMinute: true,
    getValue: (m, pm) => (pm ? m.ccPerMin : m.averageTimeCCd),
    formatValue: (v, pm) => (pm ? `${v.toFixed(2)}초/분` : `${v.toFixed(1)}초`),
    barColorClass: "bg-indigo-400/85",
  },
  {
    id: "mercCamps",
    category: "utility",
    label: "용병 캠프",
    description: "경기당 평균 용병 캠프 점령 참여 수",
    direction: "desc",
    getValue: (m) => m.averageMercCamps,
    formatValue: (v) => `${v.toFixed(2)}회`,
    barColorClass: "bg-amber-400/85",
  },
  {
    id: "regenGlobes",
    category: "utility",
    label: "회복 구슬",
    description: "경기당 평균 회복 구슬 획득 수",
    direction: "desc",
    getValue: (m) => m.averageRegenGlobes,
    formatValue: (v) => `${v.toFixed(1)}개`,
    barColorClass: "bg-emerald-400/85",
  },
];

export interface RankedLeaderboardEntry {
  readonly player: PlayerPerformanceRankingItem;
  readonly value: number;
  readonly barPercent: number;
}

export function getMetricSpec(metricId: MetricId): LeaderboardMetricSpec {
  return LEADERBOARD_METRICS.find((m) => m.id === metricId) ?? LEADERBOARD_METRICS[0];
}

export function buildRankedEntries(input: {
  readonly players: ReadonlyArray<PlayerPerformanceRankingItem>;
  readonly metric: LeaderboardMetricSpec;
  readonly minGames: number;
  readonly perMinute: boolean;
}): {
  readonly entries: RankedLeaderboardEntry[];
  readonly maxScale: number;
} {
  const usePerMinute = Boolean(input.metric.supportsPerMinute && input.perMinute);
  const qualified = input.players
    .filter((player) => player.totalGames >= input.minGames)
    .map((player) => ({
      player,
      value: input.metric.getValue(player, usePerMinute),
    }))
    .filter((item): item is { player: PlayerPerformanceRankingItem; value: number } => item.value !== null)
    .toSorted((a, b) => {
      const diff = input.metric.direction === "asc" ? a.value - b.value : b.value - a.value;
      return diff !== 0 ? diff : b.player.totalGames - a.player.totalGames;
    });

  if (qualified.length === 0) {
    return { entries: [], maxScale: 0 };
  }

  const maxValue = Math.max(...qualified.map((q) => q.value));
  const minValue = Math.min(...qualified.map((q) => q.value));

  const entries: RankedLeaderboardEntry[] = qualified.map((item) => {
    let barPercent = 0;
    if (input.metric.direction === "asc") {
      // 낮을수록 좋은 지표는 1위가 100%, 최댓값이 15%가 되도록 역비율 스케일링
      const span = Math.max(maxValue - minValue, 0.001);
      barPercent = maxValue === minValue ? 100 : Math.round(15 + ((maxValue - item.value) / span) * 85);
    } else {
      barPercent = maxValue > 0 ? Math.round((item.value / maxValue) * 100) : 0;
    }

    return {
      player: item.player,
      value: item.value,
      barPercent: Math.max(4, Math.min(100, barPercent)),
    };
  });

  return { entries, maxScale: maxValue };
}

export function computeClubAvgMarkerPercent(input: {
  readonly entries: ReadonlyArray<RankedLeaderboardEntry>;
  readonly metric: LeaderboardMetricSpec;
  readonly clubAvgValue: number | null;
}): number | null {
  if (input.clubAvgValue === null || input.entries.length === 0) return null;
  const values = input.entries.map((e) => e.value);
  const maxValue = Math.max(...values);
  const minValue = Math.min(...values);

  if (input.metric.direction === "asc") {
    if (maxValue === minValue) return 50;
    const pct = 15 + ((maxValue - input.clubAvgValue) / (maxValue - minValue)) * 85;
    return Math.max(4, Math.min(98, Math.round(pct)));
  }

  if (maxValue <= 0) return null;
  return Math.max(4, Math.min(98, Math.round((input.clubAvgValue / maxValue) * 100)));
}
