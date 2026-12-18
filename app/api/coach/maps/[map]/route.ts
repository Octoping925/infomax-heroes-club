import { NextRequest, NextResponse } from "next/server";
import { parseClampedIntegerParam, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachMapIntel } from "@/domain/hots/service/coach/map";
import { toCoachErrorResponse } from "../../error-response";

type RouteParams = {
  params: Promise<{ map: string }>;
};

/**
 * 코치 봇용 맵 인텔 조회 (내전 메타 + 외부 메타 + 최근 밴픽/피드백)
 * GET /api/coach/maps/[map]?year=&minGames=3&recentDrafts=5
 */
export async function GET(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { map } = await params;
    const { searchParams } = request.nextUrl;
    const year = parseYearParam(searchParams.get("year"));
    const minGames = parseClampedIntegerParam(searchParams, {
      keys: ["minGames"],
      min: 1,
      max: 100,
      fallback: 3,
    });
    const recentDrafts = parseClampedIntegerParam(searchParams, {
      keys: ["recentDrafts"],
      min: 1,
      max: 15,
      fallback: 5,
    });

    const data = await getCoachMapIntel(prisma, {
      map,
      year,
      minGames,
      recentDrafts,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 맵 인텔 조회 오류");
  }
}
