import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import {
  ADMIN_PLAYER_SELECT,
  type AdminPlayerListItem,
  toAdminPlayerListItems,
} from "@/domain/hots/service/admin-players";
import { revalidateMatchPages } from "@/config/revalidate";

export type { AdminPlayerListItem } from "@/domain/hots/service/admin-players";

function isUniqueConstraintError(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: unknown }).code === "P2002";
}

/**
 * 관리자용 전체 플레이어 목록 조회 API (탈퇴일 포함)
 * GET /api/admin/players
 */
export async function GET(): Promise<NextResponse<AdminPlayerListItem[] | { error: string }>> {
  try {
    const players = await prisma.player.findMany({ select: ADMIN_PLAYER_SELECT, orderBy: [{ name: "asc" }] });
    const response = toAdminPlayerListItems(players, new Date());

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

/**
 * 관리자용 신규 동호회 멤버 추가 API
 * POST /api/admin/players
 */
export async function POST(request: NextRequest): Promise<NextResponse<AdminPlayerListItem | { error: string }>> {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "올바른 JSON 요청 본문이 필요합니다." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (typeof body !== "object" || body === null) {
      return NextResponse.json(
        { error: "이름과 닉네임을 모두 입력해 주세요." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const rawName = (body as { name?: unknown }).name;
    const rawNickname = (body as { nickname?: unknown }).nickname;
    const name = typeof rawName === "string" ? rawName.trim() : "";
    const nickname = typeof rawNickname === "string" ? rawNickname.trim() : "";

    if (!name || !nickname) {
      return NextResponse.json(
        { error: "이름과 닉네임을 모두 입력해 주세요." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }

    const existing = await prisma.player.findUnique({
      where: { nickname },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "이미 등록된 닉네임입니다." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    const created = await prisma.player.create({
      data: {
        name,
        nickname,
      },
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
        id: created.id,
        name: created.name,
        nickname: created.nickname,
        withdrawnAt: created.withdrawnAt ? created.withdrawnAt.toISOString() : null,
        matchCount: 0,
        lastPlayedAt: null,
        recentMatchCount: 0,
        daysSinceLastPlayed: null,
      },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return NextResponse.json(
        { error: "이미 등록된 닉네임입니다." },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    console.error("관리자 플레이어 추가 오류:", err);
    const message = err instanceof Error ? err.message : "멤버 추가에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
