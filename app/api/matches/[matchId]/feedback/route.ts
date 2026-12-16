import { prisma } from "@/config/prisma";
import { getMatchFeedback } from "@/domain/hots/service/match/feedback";
import type { FeedbackTarget, MatchFeedback } from "@/domain/hots/types/match-contract";
import { revalidatePath } from "next/cache";
import { type NextRequest, NextResponse } from "next/server";

const MAX_FEEDBACK_LENGTH = 50_000;
const NO_STORE = { "Cache-Control": "no-store" };
const TARGETS: ReadonlyArray<FeedbackTarget> = ["summary", "game", "draft"];

type UpdateFeedbackRequest = {
  readonly target?: unknown;
  readonly gameId?: unknown;
  readonly text?: unknown;
};

type UpdateFeedbackResponse = {
  readonly success: true;
  readonly target: FeedbackTarget;
  readonly gameId: string | null;
  readonly text: string | null;
};

type RouteContext = { params: Promise<{ matchId: string }> };

/** 피드백 페이지와, 피드백 유무 플래그를 담은 전적 페이지(ISR)를 무효화한다. */
function revalidateFeedbackPages(matchId: string): void {
  revalidatePath(`/match-history/${matchId}/feedback`);
  revalidatePath("/match-history");
}

function isFeedbackTarget(value: unknown): value is FeedbackTarget {
  return TARGETS.includes(value as FeedbackTarget);
}

/**
 * 내전의 총평·판별 경기/밴픽 피드백 조회 (공개)
 * GET /api/matches/[matchId]/feedback
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext,
): Promise<NextResponse<MatchFeedback | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const feedback = await getMatchFeedback(matchId);
    if (!feedback) {
      return NextResponse.json({ error: "내전을 찾을 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json(feedback, { headers: NO_STORE });
  } catch (err) {
    console.error("피드백 조회 오류:", err);
    return NextResponse.json({ error: "피드백 조회에 실패했습니다." }, { status: 500 });
  }
}

/**
 * 피드백 저장 (관리자 전용, proxy에서 비-GET 요청 인증)
 * PUT /api/matches/[matchId]/feedback  { target: "summary" | "game" | "draft", gameId?, text }
 * 공백뿐인 본문은 삭제(null)로 처리하고, 저장 후 그 내전의 피드백 페이지(ISR)를 무효화한다.
 */
export async function PUT(
  request: NextRequest,
  context: RouteContext,
): Promise<NextResponse<UpdateFeedbackResponse | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const body: UpdateFeedbackRequest = await request.json();
    const { target } = body;

    if (!isFeedbackTarget(target)) {
      return NextResponse.json({ error: "target은 summary, game, draft 중 하나여야 합니다." }, { status: 400 });
    }
    if (target !== "summary" && (typeof body.gameId !== "string" || body.gameId.length === 0)) {
      return NextResponse.json({ error: "gameId를 전달해주세요." }, { status: 400 });
    }
    if (body.text !== null && typeof body.text !== "string") {
      return NextResponse.json({ error: "text는 문자열 또는 null이어야 합니다." }, { status: 400 });
    }
    if (typeof body.text === "string" && body.text.length > MAX_FEEDBACK_LENGTH) {
      return NextResponse.json(
        { error: `피드백은 ${MAX_FEEDBACK_LENGTH.toLocaleString()}자 이하여야 합니다.` },
        { status: 400 },
      );
    }

    // 들여쓰기 코드블록 등 앞 공백이 의미를 가지므로 trim은 빈 값 판정에만 쓴다.
    const text = body.text?.trim() ? body.text : null;

    if (target === "summary") {
      const match = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
      if (!match) {
        return NextResponse.json({ error: "내전을 찾을 수 없습니다." }, { status: 404 });
      }
      await prisma.match.update({ where: { id: matchId }, data: { summary: text } });
      revalidateFeedbackPages(matchId);
      return NextResponse.json({ success: true, target, gameId: null, text }, { headers: NO_STORE });
    }

    const gameId = body.gameId as string;
    const game = await prisma.game.findUnique({ where: { id: gameId }, select: { matchId: true } });
    if (!game || game.matchId !== matchId) {
      return NextResponse.json({ error: "이 내전에 속한 판이 아닙니다." }, { status: 404 });
    }

    const data = target === "game" ? { feedback: text } : { draftFeedback: text };
    await prisma.game.update({ where: { id: gameId }, data });
    revalidateFeedbackPages(matchId);

    return NextResponse.json({ success: true, target, gameId, text }, { headers: NO_STORE });
  } catch (err) {
    console.error("피드백 저장 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
