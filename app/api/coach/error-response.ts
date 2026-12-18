import { NextResponse } from "next/server";
import { CoachApiError } from "@/domain/hots/service/coach/resolvers";

export function toCoachErrorResponse(error: unknown, logLabel: string): NextResponse {
  if (error instanceof CoachApiError) {
    return NextResponse.json(
      {
        error: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
      {
        status: error.status,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  console.error(`${logLabel}:`, error);
  const message = error instanceof Error ? error.message : "알 수 없는 오류";
  return NextResponse.json(
    { error: message },
    {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
