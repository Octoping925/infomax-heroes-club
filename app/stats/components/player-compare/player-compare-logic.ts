import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import type { GameMap, Hero } from "@/domain/hots/models";
import { commarize } from "@/utils/commarize";

export interface CompareMetricRow {
  readonly key: string;
  readonly label: string;
  readonly valueA: number | null;
  readonly valueB: number | null;
  readonly textA: string;
  readonly textB: string;
  readonly barPercentA: number;
  readonly barPercentB: number;
  readonly winner: "A" | "B" | "TIE";
}

export interface CommonHeroComparison {
  readonly hero: Hero;
  readonly gamesA: number;
  readonly winRateA: number | null;
  readonly gamesB: number;
  readonly winRateB: number | null;
}

export interface CommonMapComparison {
  readonly map: GameMap;
  readonly gamesA: number;
  readonly winRateA: number | null;
  readonly gamesB: number;
  readonly winRateB: number | null;
}

type MetricDef = {
  readonly key: string;
  readonly label: string;
  readonly direction: "desc" | "asc";
  readonly getValue: (o: PlayerOverviewResponse) => number | null;
  readonly format: (v: number) => string;
};

const COMPARE_METRICS: ReadonlyArray<MetricDef> = [
  {
    key: "matchWinRate",
    label: "내전 승률",
    direction: "desc",
    getValue: (o) => (o.matchStats.totalGames > 0 ? o.matchStats.winRate : null),
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: "gameWinRate",
    label: "경기 승률",
    direction: "desc",
    getValue: (o) => (o.gameStats.totalGames > 0 ? o.gameStats.winRate : null),
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: "opRank",
    label: "평균 OP 순위",
    direction: "asc",
    getValue: (o) =>
      o.performance.totalGames > 0 && o.performance.averageOpRank > 0 ? o.performance.averageOpRank : null,
    format: (v) => `${v.toFixed(2)}위`,
  },
  {
    key: "mvpRate",
    label: "MVP 비율",
    direction: "desc",
    getValue: (o) => (o.performance.totalGames > 0 ? o.performance.mvpRate : null),
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: "kda",
    label: "평균 KDA",
    direction: "desc",
    getValue: (o) => (o.performance.totalGames > 0 ? o.performance.kda : null),
    format: (v) => v.toFixed(2),
  },
  {
    key: "killParticipation",
    label: "킬 관여율",
    direction: "desc",
    getValue: (o) => o.performance.killParticipation,
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    key: "heroDamagePerMin",
    label: "분당 영웅딜",
    direction: "desc",
    getValue: (o) => o.performance.heroDamagePerMin,
    format: (v) => `${commarize(v)}/분`,
  },
  {
    key: "siegeDamagePerMin",
    label: "분당 공성딜",
    direction: "desc",
    getValue: (o) => o.performance.siegeDamagePerMin,
    format: (v) => `${commarize(v)}/분`,
  },
  {
    key: "healingDonePerMin",
    label: "분당 치유량",
    direction: "desc",
    getValue: (o) => o.performance.healingDonePerMin,
    format: (v) => `${commarize(v)}/분`,
  },
  {
    key: "experiencePerMin",
    label: "분당 경험치",
    direction: "desc",
    getValue: (o) => o.performance.experiencePerMin,
    format: (v) => `${commarize(v)}/분`,
  },
  {
    key: "deadTimeRatio",
    label: "데드타임 비율",
    direction: "asc",
    getValue: (o) => o.performance.deadTimeRatio,
    format: (v) => `${v.toFixed(1)}%`,
  },
];

export function buildCompareMetricRows(
  overviewA: PlayerOverviewResponse,
  overviewB: PlayerOverviewResponse,
): CompareMetricRow[] {
  return COMPARE_METRICS.map((def) => {
    const valueA = def.getValue(overviewA);
    const valueB = def.getValue(overviewB);
    const textA = valueA !== null ? def.format(valueA) : "-";
    const textB = valueB !== null ? def.format(valueB) : "-";

    if (valueA === null || valueB === null) {
      return {
        key: def.key,
        label: def.label,
        valueA,
        valueB,
        textA,
        textB,
        barPercentA: valueA !== null ? 60 : 0,
        barPercentB: valueB !== null ? 60 : 0,
        winner: "TIE",
      };
    }

    let winner: "A" | "B" | "TIE" = "TIE";
    if (Math.abs(valueA - valueB) > 0.001) {
      if (def.direction === "asc") {
        winner = valueA < valueB ? "A" : "B";
      } else {
        winner = valueA > valueB ? "A" : "B";
      }
    }

    let barPercentA = 50;
    let barPercentB = 50;
    const maxVal = Math.max(valueA, valueB, 0);
    if (def.direction === "asc") {
      // 낮을수록 긴 바가 되도록 역비율 계산
      const sumVal = valueA + valueB;
      if (sumVal > 0) {
        barPercentA = Math.round((valueB / sumVal) * 100);
        barPercentB = Math.round((valueA / sumVal) * 100);
      }
    } else if (maxVal > 0) {
      barPercentA = Math.round((valueA / maxVal) * 100);
      barPercentB = Math.round((valueB / maxVal) * 100);
    }

    return {
      key: def.key,
      label: def.label,
      valueA,
      valueB,
      textA,
      textB,
      barPercentA: Math.max(8, Math.min(100, barPercentA)),
      barPercentB: Math.max(8, Math.min(100, barPercentB)),
      winner,
    };
  });
}

export function buildCommonHeroComparisons(
  overviewA: PlayerOverviewResponse,
  overviewB: PlayerOverviewResponse,
  limit = 6,
): CommonHeroComparison[] {
  const mapB = new Map(overviewB.heroStats.map((h) => [h.hero, h]));
  return overviewA.heroStats
    .filter((hA) => {
      const hB = mapB.get(hA.hero);
      return Boolean(hB && hA.totalGames >= 2 && hB.totalGames >= 2);
    })
    .map((hA) => {
      const hB = mapB.get(hA.hero)!;
      return {
        hero: hA.hero,
        gamesA: hA.totalGames,
        winRateA: hA.winRate,
        gamesB: hB.totalGames,
        winRateB: hB.winRate,
      };
    })
    .toSorted((a, b) => b.gamesA + b.gamesB - (a.gamesA + a.gamesB))
    .slice(0, limit);
}

export function buildCommonMapComparisons(
  overviewA: PlayerOverviewResponse,
  overviewB: PlayerOverviewResponse,
  limit = 6,
): CommonMapComparison[] {
  const mapB = new Map(overviewB.mapStats.map((m) => [m.map, m]));
  return overviewA.mapStats
    .filter((mA) => {
      const mB = mapB.get(mA.map);
      return Boolean(mB && mA.totalGames >= 3 && mB.totalGames >= 3);
    })
    .map((mA) => {
      const mB = mapB.get(mA.map)!;
      return {
        map: mA.map,
        gamesA: mA.totalGames,
        winRateA: mA.winRate,
        gamesB: mB.totalGames,
        winRateB: mB.winRate,
      };
    })
    .toSorted((a, b) => b.gamesA + b.gamesB - (a.gamesA + a.gamesB))
    .slice(0, limit);
}
