import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import type { PlayerOverviewResponse } from "@/app/api/stats/types";
import { parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { fetchPlayerOverview } from "@/domain/hots/service/personal-overview";

type RouteParams = {
  params: Promise<{ nickname: string }>;
};

/**
 * 특정 플레이어의 개인 통계 통합 조회
 * GET /api/stats/players/[nickname]/overview?year=
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams,
): Promise<NextResponse<PlayerOverviewResponse | { error: string }>> {
  const { nickname } = await params;
  const year = parseYearParam(request.nextUrl.searchParams.get("year"));

  const overview = await fetchPlayerOverview(prisma, nickname, year);
  if (!overview) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  return NextResponse.json(overview, { headers: STATS_CACHE_HEADERS });
}
