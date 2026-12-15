import { prisma } from "@/config/prisma";
import { type NextRequest, NextResponse } from "next/server";

const MAX_FEEDBACK_LENGTH = 50_000;
const NO_STORE = { "Cache-Control": "no-store" };

type FeedbackMapResponse = {
  readonly feedbacks: Record<string, string>;
};

type UpdateFeedbackRequest = {
  readonly gameId?: unknown;
  readonly feedback?: unknown;
};

type UpdateFeedbackResponse = {
  readonly success: true;
  readonly gameId: string;
  readonly feedback: string | null;
};

type RouteContext = { params: Promise<{ matchId: string }> };

/**
 * 내전의 판별 피드백 조회 (공개)
 * GET /api/matches/[matchId]/feedback
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse<FeedbackMapResponse | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const games = await prisma.game.findMany({
      where: { matchId, feedback: { not: null } },
      select: { id: true, feedback: true },
    });

    const feedbacks: Record<string, string> = {};
    for (const game of games) {
      if (game.feedback !== null) {
        feedbacks[game.id] = game.feedback;
      }
    }

    return NextResponse.json({ feedbacks }, { headers: NO_STORE });
  } catch (err) {
    console.error("판별 피드백 조회 오류:", err);
    return NextResponse.json({ error: "피드백 조회에 실패했습니다." }, { status: 500 });
  }
}

/**
 * 판별 피드백 저장 (관리자 전용, proxy에서 비-GET 요청 인증)
 * PUT /api/matches/[matchId]/feedback  { gameId, feedback }
 * 공백뿐인 본문은 삭제(null)로 처리한다.
 */
export async function PUT(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse<UpdateFeedbackResponse | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const body: UpdateFeedbackRequest = await request.json();

    if (typeof body.gameId !== "string" || body.gameId.length === 0) {
      return NextResponse.json({ error: "gameId를 전달해주세요." }, { status: 400 });
    }
    if (body.feedback !== null && typeof body.feedback !== "string") {
      return NextResponse.json({ error: "feedback은 문자열 또는 null이어야 합니다." }, { status: 400 });
    }
    if (typeof body.feedback === "string" && body.feedback.length > MAX_FEEDBACK_LENGTH) {
      return NextResponse.json(
        { error: `피드백은 ${MAX_FEEDBACK_LENGTH.toLocaleString()}자 이하여야 합니다.` },
        { status: 400 },
      );
    }

    const gameId = body.gameId;
    const game = await prisma.game.findUnique({ where: { id: gameId }, select: { matchId: true } });
    if (!game || game.matchId !== matchId) {
      return NextResponse.json({ error: "이 내전에 속한 판이 아닙니다." }, { status: 404 });
    }

    // 들여쓰기 코드블록 등 앞 공백이 의미를 가지므로 trim은 빈 값 판정에만 쓴다.
    const feedback = body.feedback?.trim() ? body.feedback : null;
    await prisma.game.update({ where: { id: gameId }, data: { feedback } });

    return NextResponse.json({ success: true, gameId, feedback }, { headers: NO_STORE });
  } catch (err) {
    console.error("판별 피드백 저장 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
