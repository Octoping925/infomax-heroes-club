import type {
  DraftHelperResponse,
  DraftMapHeroStat,
  DraftMatchupEdge,
  DraftSynergyEdge,
  HeroCounterPickResponse,
} from "@/app/api/stats/types";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { GameMap, Hero, HeroRole } from "@/domain/hots/models";
import { round } from "es-toolkit";

export interface DraftRecommendationReason {
  readonly kind: "counter" | "synergy" | "map";
  readonly label: string;
  readonly valueText: string;
  readonly positive: boolean;
}

export interface DraftPickRecommendation {
  readonly heroSummary: HeroCounterPickResponse;
  readonly score: number;
  readonly reasons: ReadonlyArray<DraftRecommendationReason>;
}

export function recommendDraftPicks(input: {
  readonly data: DraftHelperResponse;
  readonly selectedMap: GameMap | null;
  readonly enemyHeroes: ReadonlyArray<Hero>;
  readonly allyHeroes: ReadonlyArray<Hero>;
  readonly roleFilter: HeroRole | "ALL";
  readonly minHeroGames?: number;
  readonly limit?: number;
}): DraftPickRecommendation[] {
  const { data, selectedMap, enemyHeroes, allyHeroes, roleFilter, minHeroGames = 3, limit = 8 } = input;
  const hasAnyCriteria = Boolean(selectedMap || enemyHeroes.length > 0 || allyHeroes.length > 0);
  if (!hasAnyCriteria) return [];

  const excluded = new Set<Hero>([...enemyHeroes, ...allyHeroes]);
  const matchupByKey = new Map<string, DraftMatchupEdge>();
  for (const edge of data.matchups) {
    matchupByKey.set(`${edge.hero}:${edge.opponentHero}`, edge);
  }

  const synergyByKey = new Map<string, DraftSynergyEdge>();
  for (const edge of data.synergies) {
    synergyByKey.set(`${edge.heroA}:${edge.heroB}`, edge);
    synergyByKey.set(`${edge.heroB}:${edge.heroA}`, edge);
  }

  const mapStatByHero = new Map<Hero, DraftMapHeroStat>();
  if (selectedMap) {
    for (const stat of data.mapStats) {
      if (stat.map === selectedMap) {
        mapStatByHero.set(stat.hero, stat);
      }
    }
  }

  const results: DraftPickRecommendation[] = [];

  for (const heroSummary of data.heroes) {
    if (excluded.has(heroSummary.hero)) continue;
    if (heroSummary.totalGames < minHeroGames) continue;
    if (roleFilter !== "ALL" && HERO_CATALOG[heroSummary.hero].role !== roleFilter) continue;

    const reasons: DraftRecommendationReason[] = [];
    let counterScore = 0;
    let counterHits = 0;

    for (const enemy of enemyHeroes) {
      const edge = matchupByKey.get(`${heroSummary.hero}:${enemy}`);
      if (!edge) continue;
      const confidence = Math.min(1, edge.games / 8);
      counterScore += edge.deltaPercentPoint * confidence;
      counterHits += 1;
      reasons.push({
        kind: "counter",
        label: `vs ${HERO_CATALOG[enemy].nameKo}`,
        valueText: `${edge.deltaPercentPoint >= 0 ? "+" : ""}${edge.deltaPercentPoint}%p (${edge.wins}승${edge.losses}패)`,
        positive: edge.deltaPercentPoint >= 0,
      });
    }

    let synergyScore = 0;
    let synergyHits = 0;
    for (const ally of allyHeroes) {
      const edge = synergyByKey.get(`${heroSummary.hero}:${ally}`);
      if (!edge) continue;
      const confidence = Math.min(1, edge.games / 8);
      synergyScore += edge.synergyLift * confidence;
      synergyHits += 1;
      reasons.push({
        kind: "synergy",
        label: `× ${HERO_CATALOG[ally].nameKo}`,
        valueText: `${edge.synergyLift >= 0 ? "+" : ""}${edge.synergyLift}%p (${edge.wins}승${edge.losses}패)`,
        positive: edge.synergyLift >= 0,
      });
    }

    let mapScore = 0;
    let mapHit = false;
    if (selectedMap) {
      const stat = mapStatByHero.get(heroSummary.hero);
      if (stat) {
        const confidence = Math.min(1, stat.games / 8);
        mapScore = (stat.winRate - 50) * confidence;
        mapHit = true;
        reasons.push({
          kind: "map",
          label: "선택 맵",
          valueText: `${stat.winRate}% (${stat.wins}승${stat.losses}패)`,
          positive: stat.winRate >= 50,
        });
      }
    }

    if (counterHits === 0 && synergyHits === 0 && !mapHit) {
      continue;
    }

    const avgCounter = counterHits > 0 ? counterScore / counterHits : 0;
    const avgSynergy = synergyHits > 0 ? synergyScore / synergyHits : 0;

    // 활성화된 신호 가중치 합산 + 기본 승률 소폭 반영
    const weightedTotal =
      avgCounter * 0.5 + avgSynergy * 0.25 + mapScore * 0.25 + (heroSummary.baseWinRate - 50) * 0.15;

    results.push({
      heroSummary,
      score: round(weightedTotal, 1),
      reasons,
    });
  }

  return results
    .toSorted((a, b) => b.score - a.score || b.heroSummary.totalGames - a.heroSummary.totalGames)
    .slice(0, limit);
}
