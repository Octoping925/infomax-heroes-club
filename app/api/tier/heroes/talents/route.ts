import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import { HERO_CATALOG } from "@/domain/hots/constants";
import type { Hero } from "@/domain/hots/models";
import { createHeroTalentBuildStore } from "@/domain/hots/repositories/hero-talent-build-snapshot";
import { parseHeroMetaAudience } from "@/domain/hots/service/hero-meta/hero-meta-filters";
import {
  mergeBuildsByFinalTalent,
  rankHeroTalentBuilds,
  TALENT_BUILD_STALE_MS,
  type HeroTalentBuildRow,
} from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { resolveTalentImagePath } from "@/domain/hots/service/talent-resolver";

export async function GET(request: NextRequest) {
  const audience = parseHeroMetaAudience(request.nextUrl.searchParams.get("audience"));
  const heroValue = request.nextUrl.searchParams.get("hero");
  const headers = { "Cache-Control": "no-store" };

  if (!audience) {
    return NextResponse.json(
      { status: "invalid", error: "지원하지 않는 모드·리그 분류입니다." },
      { status: 400, headers },
    );
  }

  if (!heroValue || !Object.hasOwn(HERO_CATALOG, heroValue)) {
    return NextResponse.json({ status: "invalid", error: "지원하지 않는 영웅입니다." }, { status: 400, headers });
  }

  const hero = heroValue as Hero;

  try {
    const { snapshot, heroBuilds } = await createHeroTalentBuildStore(prisma).getHeroBuilds(audience, hero);
    const fetchedAt = heroBuilds?.fetchedAt ?? snapshot?.fetchedAt ?? null;
    const patch = heroBuilds?.patch ?? snapshot?.patch ?? null;

    if (!fetchedAt || !patch) {
      return NextResponse.json(
        { status: "pending", audience, hero, builds: [], updatedAt: null, patch: null },
        { headers },
      );
    }

    const withImages = (heroBuilds?.builds ?? []).map((build) => ({
      ...build,
      talents: build.talents.map((slot) => ({
        ...slot,
        imagePath: resolveTalentImagePath(hero, [slot.title, slot.talentName, slot.icon]),
      })),
    }));

    const ranked: HeroTalentBuildRow[] = rankHeroTalentBuilds(mergeBuildsByFinalTalent(withImages), "winRate");

    return NextResponse.json(
      {
        status: "ready",
        audience,
        hero,
        builds: ranked,
        updatedAt: fetchedAt.toISOString(),
        patch,
        stale: Date.now() - fetchedAt.getTime() >= TALENT_BUILD_STALE_MS,
      },
      { headers },
    );
  } catch (error) {
    console.error("영웅 특성 빌드 DB 조회 오류:", error);
    return NextResponse.json(
      { status: "error", error: "저장된 특성 빌드 정보를 불러오지 못했습니다." },
      { status: 500, headers },
    );
  }
}
