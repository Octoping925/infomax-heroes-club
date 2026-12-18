import { NextRequest, NextResponse } from "next/server";
import { parseClampedIntegerParam, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachPlayerProfile } from "@/domain/hots/service/coach/player";
import { toCoachErrorResponse } from "../../error-response";

type RouteParams = {
  params: Promise<{ nickname: string }>;
};

/**
 * 코치 봇용 선수 심층 프로필 조회 (닉네임 기준, 실명 제외)
 * GET /api/coach/players/[nickname]?map=&year=&recentLimit=10
 */
export async function GET(request: NextRequest, { params }: RouteParams): Promise<NextResponse> {
  try {
    const { nickname } = await params;
    const { searchParams } = request.nextUrl;
    const year = parseYearParam(searchParams.get("year"));
    const map = searchParams.get("map");
    const recentLimit = parseClampedIntegerParam(searchParams, {
      keys: ["recentLimit"],
      min: 1,
      max: 30,
      fallback: 10,
    });

    const data = await getCoachPlayerProfile(prisma, {
      nickname,
      map,
      year,
      recentLimit,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 선수 프로필 조회 오류");
  }
}
