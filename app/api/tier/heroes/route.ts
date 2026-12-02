import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import { HERO_CATALOG, MAP_CATALOG } from "@/domain/hots/constants";
import type { GameMap, Hero } from "@/domain/hots/models";
import { createHeroMetaDailyStore } from "@/domain/hots/repositories/hero-meta-snapshot";
import { parseHeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import { gradeHeroStats, type HeroMetaStat } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import { rankHeroMaps } from "@/app/tier/rank-hero-maps";

// Older snapshots stored a full-precision wins/games ratio, while Heroes Profile publishes two decimals.
function roundWinRates(stats: HeroMetaStat[]): HeroMetaStat[] {
  return stats.map((row) => ({ ...row, winRate: Number(row.winRate.toFixed(2)) }));
}

export async function GET(request: NextRequest) {
  const audience = parseHeroMetaAudience(request.nextUrl.searchParams.get("audience"));
  const mapValue = request.nextUrl.searchParams.get("map");
  const heroValue = request.nextUrl.searchParams.get("hero");
  const headers = { "Cache-Control": "no-store" };
  if (!audience) {
    return NextResponse.json({ status: "invalid", error: "지원하지 않는 리그 분류입니다." }, { status: 400, headers });
  }
  if (mapValue && !Object.hasOwn(MAP_CATALOG, mapValue)) {
    return NextResponse.json({ status: "invalid", error: "지원하지 않는 맵입니다." }, { status: 400, headers });
  }
  if (heroValue && !Object.hasOwn(HERO_CATALOG, heroValue)) {
    return NextResponse.json({ status: "invalid", error: "지원하지 않는 영웅입니다." }, { status: 400, headers });
  }

  try {
    const snapshot = await createHeroMetaDailyStore(prisma).get(audience);
    const availableMaps = Object.keys(MAP_CATALOG)
      .filter((map) => snapshot?.mapStats && map in snapshot.mapStats)
      .map((id) => ({ id: id as GameMap, name: MAP_CATALOG[id as GameMap].nameKo }));
    if (heroValue) {
      const { mapStats, mapFetchedAt, mapPatch } = snapshot ?? {};
      if (!mapStats || !mapFetchedAt || !mapPatch) {
        return NextResponse.json(
          { status: "pending", audience, hero: heroValue, rows: [], updatedAt: null, patch: null },
          { headers },
        );
      }
      const rounded = Object.fromEntries(
        Object.entries(mapStats).map(([map, stats]) => [map, roundWinRates(stats)]),
      ) as typeof mapStats;
      return NextResponse.json(
        {
          status: "ready",
          audience,
          hero: heroValue,
          rows: rankHeroMaps(rounded, heroValue as Hero),
          updatedAt: mapFetchedAt.toISOString(),
          patch: mapPatch,
          stale: Date.now() - mapFetchedAt.getTime() >= 86_400_000,
        },
        { headers },
      );
    }
    const isMapQuery = mapValue !== null;
    const stats = isMapQuery ? snapshot?.mapStats?.[mapValue as GameMap] : snapshot?.stats;
    const fetchedAt = isMapQuery ? snapshot?.mapFetchedAt : snapshot?.fetchedAt;
    const patch = isMapQuery ? snapshot?.mapPatch : snapshot?.patch;
    if (!stats || !fetchedAt || !patch) {
      return NextResponse.json(
        {
          status: "pending",
          audience,
          map: mapValue,
          maps: availableMaps,
          rows: [],
          updatedAt: null,
          patch: null,
        },
        { headers },
      );
    }
    return NextResponse.json(
      {
        status: "ready",
        audience,
        map: mapValue,
        maps: availableMaps,
        rows: gradeHeroStats(roundWinRates(stats)),
        updatedAt: fetchedAt.toISOString(),
        patch,
        stale: Date.now() - fetchedAt.getTime() >= 86_400_000,
      },
      { headers },
    );
  } catch (error) {
    console.error("영웅 메타 DB 조회 오류:", error);
    return NextResponse.json(
      { status: "error", error: "저장된 티어 정보를 불러오지 못했습니다." },
      { status: 500, headers },
    );
  }
}
