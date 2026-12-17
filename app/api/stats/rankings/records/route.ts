import type { ClubRecordsResponse } from "@/app/api/stats/types";
import { parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import { prisma } from "@/config/prisma";
import { fetchClubRecords } from "@/domain/hots/service/records";
import { NextResponse } from "next/server";

/**
 * 명예의 전당 · 단일 경기 및 연속 기록 조회
 * GET /api/stats/rankings/records?year=...
 */
export async function GET(request: Request): Promise<NextResponse<ClubRecordsResponse>> {
  const year = parseYearParam(new URL(request.url).searchParams.get("year"));
  const records = await fetchClubRecords(prisma, year);
  return NextResponse.json(records, { headers: STATS_CACHE_HEADERS });
}
