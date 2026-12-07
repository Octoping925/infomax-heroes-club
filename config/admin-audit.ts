import type { NextRequest } from "next/server";
import { prisma } from "@/config/prisma";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// POST지만 데이터를 바꾸지 않는 요청. 리플레이 파싱은 파일마다 한 번씩 불려 기록을 덮어버린다.
const READ_ONLY_POST_PATHS = new Set([
  "/api/matches/replays/parse",
  "/api/admin/team-balance",
  "/api/admin/strategy-report",
]);

export function isAuditedRequest(method: string, pathname: string): boolean {
  return !READ_METHODS.has(method) && !READ_ONLY_POST_PATHS.has(pathname);
}

/** 관리자 쓰기 요청을 남긴다. 기록 실패가 요청을 막으면 안 되므로 오류는 로그만 남긴다. */
export async function recordAdminRequest(request: NextRequest): Promise<void> {
  try {
    await prisma.adminAuditLog.create({
      data: {
        method: request.method,
        path: request.nextUrl.pathname,
        ip: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null,
        userAgent: request.headers.get("user-agent")?.slice(0, 300) || null,
      },
    });
  } catch (error) {
    console.error("[admin-audit] 기록 실패", error);
  }
}
