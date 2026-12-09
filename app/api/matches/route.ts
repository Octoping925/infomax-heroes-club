import { NextRequest, NextResponse } from "next/server";
import { getMatchHistory, parseTakeParam } from "@/domain/hots/service/match-service";
import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";

/**
 * 역대 내전(match) 전적 조회
 * GET /api/matches?take=50 (matchId를 주면 해당 내전 하나만)
 */
export async function GET(request: NextRequest): Promise<NextResponse<MatchHistoryItem[] | { error: string }>> {
  try {
    const take = parseTakeParam(request.nextUrl.searchParams.get("take"));
    const matchId = request.nextUrl.searchParams.get("matchId") ?? undefined;
    const response = await getMatchHistory(take, { matchId });

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    console.error("역대 내전 조회 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
