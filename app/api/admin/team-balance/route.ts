import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import {
  type BalancedTeamSuggestion,
  MatchupPreviewError,
  suggestBalancedTeams,
} from "@/domain/hots/service/matchup-preview";

/**
 * 참석자로 승률 50%에 가까운 팀 편성 추천
 * POST /api/admin/team-balance { nicknames: string[], matchType: "LUNCH" | "DINNER" }
 */
export async function POST(
  request: NextRequest,
): Promise<NextResponse<{ suggestions: BalancedTeamSuggestion[] } | { error: string }>> {
  try {
    const body = (await request.json().catch(() => null)) as { nicknames?: unknown; matchType?: unknown } | null;
    const nicknames = Array.isArray(body?.nicknames)
      ? body.nicknames.filter((n): n is string => typeof n === "string")
      : [];
    const matchType = body?.matchType === "DINNER" ? "DINNER" : "LUNCH";

    const suggestions = await suggestBalancedTeams(prisma, { nicknames, matchType, limit: 3 });
    return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof MatchupPreviewError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("팀 밸런스 추천 오류:", err);
    return NextResponse.json({ error: "팀 편성 추천에 실패했습니다." }, { status: 500 });
  }
}
