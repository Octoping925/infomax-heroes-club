import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import type { PlayerHeroTalentsResponse } from "@/app/api/stats/types";
import { parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { Hero } from "@/domain/hots/models";
import { fetchPlayerHeroTalents } from "@/domain/hots/service/personal-overview";

type RouteParams = {
  params: Promise<{ nickname: string; hero: string }>;
};

function isHero(value: string): value is Hero {
  return Object.hasOwn(HERO_CATALOG, value);
}

/**
 * 특정 플레이어의 영웅별 자주 쓴 특성 빌드 조회
 * GET /api/stats/players/[nickname]/heroes/[hero]/talents?year=
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<PlayerHeroTalentsResponse | { error: string }>> {
  const { nickname, hero } = await params;

  if (!isHero(hero)) {
    return NextResponse.json({ error: "Invalid hero" }, { status: 400 });
  }

  const year = parseYearParam(request.nextUrl.searchParams.get("year"));
  const result = await fetchPlayerHeroTalents(prisma, nickname, hero, year);

  if (!result) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  return NextResponse.json(result, { headers: STATS_CACHE_HEADERS });
}
