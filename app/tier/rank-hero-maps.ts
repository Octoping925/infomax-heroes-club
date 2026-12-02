import type { GameMap, Hero } from "@/domain/hots/models";
import {
  gradeHeroStats,
  type HeroMetaMapStats,
  type HeroMetaRow,
  type HeroMetaStat,
} from "@/domain/hots/service/hero-meta/hero-meta-tier";
import { TIER_ORDER } from "./select-visible-rows";

export interface HeroMapRow extends HeroMetaRow {
  readonly map: GameMap;
}

/** 맵마다 역할 상대 티어를 매긴 뒤 한 영웅의 행만 모아 맵 순위로 정렬한다. */
export function rankHeroMaps(mapStats: HeroMetaMapStats, hero: Hero): HeroMapRow[] {
  return (Object.entries(mapStats) as [GameMap, HeroMetaStat[]][])
    .flatMap(([map, stats]) => {
      const row = gradeHeroStats(stats).find((item) => item.hero === hero);
      return row ? [{ ...row, map }] : [];
    })
    .sort(
      (a, b) =>
        (a.tier === null ? 6 : TIER_ORDER[a.tier]) - (b.tier === null ? 6 : TIER_ORDER[b.tier]) ||
        (b.tierScore ?? -1) - (a.tierScore ?? -1) ||
        b.winRate - a.winRate,
    );
}
