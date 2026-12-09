import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import { parseWithdrawnAtInput } from "@/domain/hots/utils/player-withdrawal";
import { revalidateMatchPages } from "@/config/revalidate";

export type UpdatePlayerWithdrawalResponse = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt: string | null;
};

/**
 * 플레이어 동호회 탈퇴 여부 및 탈퇴일 수정 API
 * PATCH /api/admin/players/[playerId]
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ playerId: string }> },
): Promise<NextResponse<UpdatePlayerWithdrawalResponse | { error: string }>> {
  try {
    const { playerId } = await context.params;
    const trimmedId = playerId.trim();
    if (!trimmedId) {
      return NextResponse.json(
        { error: "유효한 플레이어 ID가 필요합니다." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 요청 본문이 필요합니다." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (typeof body !== "object" || body === null || !("withdrawnAt" in body)) {
      return NextResponse.json(
        { error: "withdrawnAt 필드가 필요합니다. (날짜 문자열 또는 null)" },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const parsed = parseWithdrawnAtInput((body as { withdrawnAt: unknown }).withdrawnAt);
    if (!parsed.ok) {
      return NextResponse.json(
        { error: "withdrawnAt은 올바른 날짜(YYYY-MM-DD 또는 ISO 문자열)이거나 null이어야 합니다." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const existing = await prisma.player.findUnique({
      where: { id: trimmedId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "존재하지 않는 플레이어입니다." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    const updated = await prisma.player.update({
      where: { id: trimmedId },
      data: { withdrawnAt: parsed.value },
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
      },
    });
    revalidateMatchPages();

    return NextResponse.json(
      {
        id: updated.id,
        name: updated.name,
        nickname: updated.nickname,
        withdrawnAt: updated.withdrawnAt ? updated.withdrawnAt.toISOString() : null,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    console.error("플레이어 탈퇴 여부 수정 오류:", err);
    const message = err instanceof Error ? err.message : "탈퇴 여부 저장에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
