import { NextRequest, NextResponse } from "next/server";
import {
  parseBoolean,
  parseClampedIntegerParam,
  parseYearParam,
  STATS_CACHE_HEADERS,
} from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachDraftReviews } from "@/domain/hots/service/coach/draft-reviews";
import { toCoachErrorResponse } from "../error-response";

/**
 * 과거 경기 밴픽·피드백 복기 검색
 * GET /api/coach/draft-reviews?map=&player=&hero=&year=&onlyWithFeedback=true&take=10
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = request.nextUrl;
    const map = searchParams.get("map");
    const player = searchParams.get("player");
    const hero = searchParams.get("hero");
    const year = parseYearParam(searchParams.get("year"));
    const onlyWithFeedback = parseBoolean(searchParams.get("onlyWithFeedback")) ?? true;
    const take = parseClampedIntegerParam(searchParams, {
      keys: ["take"],
      min: 1,
      max: 30,
      fallback: 10,
    });

    const data = await getCoachDraftReviews(prisma, {
      map,
      player,
      hero,
      year,
      onlyWithFeedback,
      take,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 밴픽 복기 조회 오류");
  }
}
