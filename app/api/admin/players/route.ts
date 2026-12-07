import { NextResponse } from "next/server";
import { prisma } from "@/config/prisma";

export type AdminPlayerListItem = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt: string | null;
  readonly matchCount: number;
};

/**
 * 관리자용 전체 플레이어 목록 조회 API (탈퇴일 포함)
 * GET /api/admin/players
 */
export async function GET(): Promise<NextResponse<AdminPlayerListItem[] | { error: string }>> {
  try {
    const players = await prisma.player.findMany({
      select: {
        id: true,
        name: true,
        nickname: true,
        withdrawnAt: true,
        _count: {
          select: {
            matchTeamMembers: true,
          },
        },
      },
      orderBy: [{ name: "asc" }],
    });

    const response: AdminPlayerListItem[] = players
      .map((player) => ({
        id: player.id,
        name: player.name,
        nickname: player.nickname,
        withdrawnAt: player.withdrawnAt ? player.withdrawnAt.toISOString() : null,
        matchCount: player._count.matchTeamMembers,
      }))
      .toSorted((left, right) => {
        const leftWithdrawn = left.withdrawnAt !== null;
        const rightWithdrawn = right.withdrawnAt !== null;
        if (leftWithdrawn !== rightWithdrawn) {
          return leftWithdrawn ? 1 : -1;
        }
        return left.name.localeCompare(right.name, "ko");
      });

    return NextResponse.json(response, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("관리자 플레이어 목록 조회 오류:", err);
    const message = err instanceof Error ? err.message : "플레이어 목록을 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
