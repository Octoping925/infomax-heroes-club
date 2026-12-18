import { NextRequest, NextResponse } from "next/server";
import { parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachCatalog } from "@/domain/hots/service/coach/catalog";
import { toCoachErrorResponse } from "../error-response";

/**
 * 코치 봇 기준 사전 조회 (활동 선수, 맵, 영웅, 역할 목록)
 * GET /api/coach/catalog?year=
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const year = parseYearParam(request.nextUrl.searchParams.get("year"));
    const data = await getCoachCatalog(prisma, year);
    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 카탈로그 조회 오류");
  }
}
