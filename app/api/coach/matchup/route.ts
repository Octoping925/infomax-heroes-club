import { NextRequest, NextResponse } from "next/server";
import { STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { getCoachMatchupBrief } from "@/domain/hots/service/coach/matchup";
import { CoachApiError, parseCsvParam } from "@/domain/hots/service/coach/resolvers";
import { toCoachErrorResponse } from "../error-response";

/**
 * 경기 전 매치업·밴픽 브리핑 조회
 * GET /api/coach/matchup?ally=a,b,c&enemy=d,e,f&maps=SkyTemple,CursedHollow
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = request.nextUrl;
    const allyNicknames = parseCsvParam(searchParams.get("ally"));
    const enemyNicknames = parseCsvParam(searchParams.get("enemy"));
    const maps = parseCsvParam(searchParams.get("maps") ?? searchParams.get("map"));

    const data = await getCoachMatchupBrief(prisma, {
      allyNicknames,
      enemyNicknames,
      maps,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 매치업 브리핑 조회 오류");
  }
}

type MatchupPostBody = {
  readonly allyNicknames?: ReadonlyArray<string>;
  readonly ally?: ReadonlyArray<string>;
  readonly enemyNicknames?: ReadonlyArray<string>;
  readonly enemy?: ReadonlyArray<string>;
  readonly maps?: ReadonlyArray<string>;
  readonly selectedMaps?: ReadonlyArray<string>;
  readonly map?: string;
};

/**
 * 경기 전 매치업·밴픽 브리핑 조회 (JSON body)
 * POST /api/coach/matchup
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = (await request.json().catch(() => null)) as MatchupPostBody | null;
    if (!body || typeof body !== "object") {
      throw new CoachApiError("요청 본문(JSON)을 읽을 수 없습니다.", 400);
    }

    const allyNicknames = Array.isArray(body.allyNicknames)
      ? body.allyNicknames
      : Array.isArray(body.ally)
        ? body.ally
        : [];
    const enemyNicknames = Array.isArray(body.enemyNicknames)
      ? body.enemyNicknames
      : Array.isArray(body.enemy)
        ? body.enemy
        : [];
    const maps = Array.isArray(body.maps)
      ? body.maps
      : Array.isArray(body.selectedMaps)
        ? body.selectedMaps
        : typeof body.map === "string" && body.map.trim()
          ? [body.map]
          : [];

    const data = await getCoachMatchupBrief(prisma, {
      allyNicknames,
      enemyNicknames,
      maps,
    });

    return NextResponse.json(data, { headers: STATS_CACHE_HEADERS });
  } catch (error) {
    return toCoachErrorResponse(error, "코치 매치업 브리핑 생성 오류");
  }
}
