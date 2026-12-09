import { prisma } from "@/config/prisma";
import { normalizeYoutubeUrlOrNull } from "@/domain/hots/utils/youtube";
import { NextRequest, NextResponse } from "next/server";
import { revalidateMatchPages } from "@/config/revalidate";

type UpdateMatchMetaRequest = {
  readonly youtubeUrl?: string | null;
};

type UpdateMatchMetaResponse = {
  readonly success: true;
  readonly matchId: string;
  readonly youtubeUrl: string | null;
};

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ matchId: string }> },
): Promise<NextResponse<UpdateMatchMetaResponse | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const body: UpdateMatchMetaRequest = await request.json();

    if (!Object.hasOwn(body, "youtubeUrl")) {
      return NextResponse.json({ error: "youtubeUrl 필드를 전달해주세요." }, { status: 400 });
    }

    let normalizedYoutubeUrl: string | null;
    try {
      normalizedYoutubeUrl = normalizeYoutubeUrlOrNull(body.youtubeUrl ?? null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "유효하지 않은 유튜브 링크입니다.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const exists = await prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true },
    });

    if (!exists) {
      return NextResponse.json({ error: "존재하지 않는 내전입니다." }, { status: 404 });
    }

    await prisma.match.update({
      where: { id: matchId },
      data: {
        youtubeUrl: normalizedYoutubeUrl,
      },
    });
    revalidateMatchPages();

    return NextResponse.json(
      {
        success: true,
        matchId,
        youtubeUrl: normalizedYoutubeUrl,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("내전 메타 저장 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * 내전 삭제 (관리자 전용, proxy에서 비-GET 요청 인증)
 * DELETE /api/matches/[matchId]
 */
export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ matchId: string }> },
): Promise<NextResponse<{ success: true; matchId: string } | { error: string }>> {
  try {
    const { matchId } = await context.params;
    const exists = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
    if (!exists) {
      return NextResponse.json({ error: "존재하지 않는 내전입니다." }, { status: 404 });
    }

    // game_teams.sourceMatchTeamId가 ON DELETE RESTRICT라 경기를 먼저 지워야 match_teams cascade가 막히지 않는다.
    await prisma.$transaction([
      prisma.game.deleteMany({ where: { matchId } }),
      prisma.match.delete({ where: { id: matchId } }),
    ]);
    revalidateMatchPages();

    return NextResponse.json({ success: true, matchId }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("내전 삭제 오류:", err);
    const message = err instanceof Error ? err.message : "알 수 없는 오류";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
