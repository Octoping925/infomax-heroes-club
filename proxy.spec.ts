import { type NextFetchEvent, NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { recordAdminRequest } = vi.hoisted(() => ({ recordAdminRequest: vi.fn() }));

vi.mock("@/config/admin-audit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/config/admin-audit")>()),
  recordAdminRequest,
}));
vi.mock("@/config/prisma", () => ({ prisma: {} }));

import { ADMIN_SESSION_COOKIE_NAME, createAdminSessionToken } from "@/config/admin-auth";
import { proxy } from "./proxy";

function call(method: string, path: string, withSession: boolean) {
  const headers = new Headers();
  if (withSession) headers.set("cookie", `${ADMIN_SESSION_COOKIE_NAME}=${createAdminSessionToken()}`);
  const event = { waitUntil: vi.fn() } as unknown as NextFetchEvent;
  const response = proxy(new NextRequest(`http://localhost${path}`, { method, headers }), event);
  return { response, event };
}

describe("proxy admin audit", () => {
  beforeEach(() => {
    process.env.ADMIN_ACCESS_PASSWORD = "secret";
    recordAdminRequest.mockReset().mockResolvedValue(undefined);
  });

  it("인증된 관리자 쓰기 요청을 기록한다", () => {
    const { response, event } = call("DELETE", "/api/matches/m1", true);
    expect(response.status).toBe(200);
    expect(recordAdminRequest).toHaveBeenCalledOnce();
    expect(event.waitUntil).toHaveBeenCalledOnce();
  });

  it("읽기 요청, 읽기 전용 POST, 미인증 요청은 기록하지 않는다", () => {
    call("GET", "/admin/players", true);
    call("POST", "/api/matches/replays/parse", true);
    const unauthorized = call("POST", "/api/admin/players", false);
    expect(unauthorized.response.status).toBe(401);
    expect(recordAdminRequest).not.toHaveBeenCalled();
  });
});
