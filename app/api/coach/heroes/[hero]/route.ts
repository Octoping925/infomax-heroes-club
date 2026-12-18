import { NextRequest, NextResponse } from "next/server";
import { parseClampedIntegerParam, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachHeroIntel } from "@/domain/hots/service/coach/hero";
import { toCoachErrorResponse } from "../../error-response";

type RouteParams = {
  params: Promise<{ hero: string }>;
};

/**
 * 코치 봇용 영웅 인텔 조회 (내전 장인, 상성, 시너지, 맵 적합도, 외부 메타)
 * GET /api/coach/heroes/[hero]?map=&year=&minGames=2
 */
export async function GET(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { hero } = await params;
    const { searchParams } = request.nextUrl;
    const year = parseYearParam(searchParams.get("year"));
    const map = searchParams.get("map");
    const minGames = parseClampedIntegerParam(searchParams, {
      keys: ["minGames"],
      min: 1,
      max: 100,
      fallback: 2,
    });

    const data = await getCoachHeroIntel(prisma, {
      hero,
      map,
      year,
      minGames,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 영웅 인텔 조회 오류");
  }
}
