import { NextResponse } from "next/server";
import { prisma } from "@/config/prisma";

export type PlayerListItem = {
  readonly id: string;
  readonly name: string;
  readonly nickname: string;
  readonly withdrawnAt?: string | null;
};

/**
 * 활동 중인 플레이어 목록 조회 API (탈퇴 유저 제외)
 * GET /api/players
 */
export async function GET(): Promise<NextResponse<PlayerListItem[]>> {
  const players = await prisma.player.findMany({
    where: {
      withdrawnAt: null,
    },
    select: {
      id: true,
      name: true,
      nickname: true,
    },
    orderBy: {
      name: "asc",
    },
  });

  return NextResponse.json(players, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
