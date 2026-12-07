import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import { buildDoorayMatchResultMessage } from "@/domain/dooray/match-result-message";
import { INFOMAX_HOTS_CLUB_MESSAGE_ROOM, MYC_TEST_MESSAGE_ROOM } from "@/domain/dooray/room";
import { sendDoorayBotMessage } from "@/domain/dooray/sender";
import { loadMatchResultSummary } from "@/domain/hots/service/match-result-summary";

type AnnounceRoomKey = "club" | "test";

const ROOM_URLS: Record<AnnounceRoomKey, string> = {
  club: INFOMAX_HOTS_CLUB_MESSAGE_ROOM,
  test: MYC_TEST_MESSAGE_ROOM,
};

/**
 * 관리자 전용 두레이 내전 결과 공지 발송 (기본은 테스트 방)
 * POST /api/admin/match-result-announce { matchId, room }
 */
export async function POST(
  request: NextRequest,
): Promise<NextResponse<{ ok: true; room: AnnounceRoomKey } | { error: string }>> {
  try {
    const body = (await request.json().catch(() => null)) as { matchId?: unknown; room?: unknown } | null;
    const matchId = typeof body?.matchId === "string" ? body.matchId : "";
    if (!matchId) {
      return NextResponse.json({ error: "matchId가 필요합니다." }, { status: 400 });
    }
    const room: AnnounceRoomKey = body?.room === "club" ? "club" : "test";

    const summary = await loadMatchResultSummary(prisma, matchId);
    if (!summary) {
      return NextResponse.json({ error: "존재하지 않는 내전입니다." }, { status: 404 });
    }

    const pageUrl = new URL("/match-history", request.url).toString();
    const response = await sendDoorayBotMessage(ROOM_URLS[room], buildDoorayMatchResultMessage(summary, pageUrl));
    if (!response.ok) {
      return NextResponse.json({ error: `두레이 전송에 실패했습니다. (HTTP ${response.status})` }, { status: 502 });
    }

    return NextResponse.json({ ok: true, room }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("두레이 내전 결과 공지 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
