import { NextRequest, NextResponse } from "next/server";
import { heroesProfileDailySource } from "@/config/heroes-profile";
import { prisma } from "@/config/prisma";
import { createHeroTalentBuildStore } from "@/domain/hots/repositories/hero-talent-build-snapshot";
import type { HeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import { refreshHeroTalentBuilds } from "@/domain/hots/service/hero-meta/hero-talent-build-refresh";

export async function handleHeroTalentBuildCron(request: NextRequest, audience: HeroMetaAudience) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const apiKey = process.env.HEROES_PROFILE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Heroes Profile API 키가 설정되지 않았습니다." }, { status: 503 });
  }

  const mode = request.nextUrl.searchParams.get("pollOnly") === "1" ? "poll-only" : "fetch";

  try {
    const result = await refreshHeroTalentBuilds({
      audience,
      mode,
      now: new Date(),
      deadline: Date.now() + 270_000,
      store: createHeroTalentBuildStore(prisma),
      source: heroesProfileDailySource(apiKey),
    });

    if (result.status === "failed") {
      console.error("Heroes Profile 특성 빌드 수집 실패:", result);
    }

    return NextResponse.json(
      { result },
      { status: result.status === "failed" ? 502 : 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Heroes Profile 특성 빌드 수집 오류:", error);
    return NextResponse.json(
      { error: "특성 빌드 통계 수집에 실패했습니다." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
