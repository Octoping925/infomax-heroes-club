import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TalentTier } from "@/domain/hots/models";
import type { HeroTalentBuildRow } from "@/domain/hots/service/hero-meta/hero-talent-builds";
import { HeroTalentBuildsSection } from "./HeroTalentBuildsSection";

function makeSlot(tier: TalentTier) {
  return {
    tier,
    title: `Talent ${tier}`,
    talentName: `AbathurTalent${tier}`,
    description: `Description ${tier}`,
    hotkey: "Q",
    cooldown: "10",
    sort: 1,
    icon: null,
    imagePath: null,
  };
}

function makeFinal(buildCopyCode: string, games: number) {
  return { talent: makeSlot(20), games, winRate: 60, buildCopyCode };
}

function makeBuild(overrides: Partial<HeroTalentBuildRow> = {}): HeroTalentBuildRow {
  return {
    games: 120,
    wins: 72,
    losses: 48,
    winRate: 60,
    conservativeWinRate: 53.1,
    isLowSample: false,
    rank: 1,
    talents: ([1, 4, 7, 10, 13, 16] as const).map(makeSlot),
    finalTalents: [makeFinal("[T1221123,Abathur]", 80), makeFinal("[T1221124,Abathur]", 40)],
    ...overrides,
  };
}

describe("HeroTalentBuildsSection", () => {
  it("renders ranked builds, copy buttons, sort toggle, and pushes low-sample builds below with badge", () => {
    const html = renderToStaticMarkup(
      createElement(HeroTalentBuildsSection, {
        result: {
          status: "ready",
          patch: "2.55.17",
          updatedAt: "2026-12-02T00:00:00.000Z",
          stale: false,
          builds: [
            makeBuild({
              games: 10,
              wins: 9,
              losses: 1,
              winRate: 90,
              isLowSample: true,
              rank: null,
              finalTalents: [makeFinal("[T2222222,Abathur]", 10)],
            }),
            makeBuild({
              games: 120,
              wins: 72,
              losses: 48,
              winRate: 60,
              isLowSample: false,
              rank: 1,
            }),
          ],
        },
      }),
    );

    expect(html).toContain("특성 빌드 순위");
    expect(html).toContain("보수적 승률순");
    expect(html).toContain("경기수순");
    expect(html).toContain("#1");
    expect(html).toContain("표본 부족");
    expect(html).toContain("빌드 복사");
    expect(html).toContain("[T1221123,Abathur]");
    expect(html).toContain("20레벨 특성 Talent 20, 40경기");
    expect(html.indexOf("#1")).toBeLessThan(html.indexOf("표본 부족"));
  });

  it("renders pending state message for twice-weekly schedule", () => {
    const html = renderToStaticMarkup(
      createElement(HeroTalentBuildsSection, {
        result: {
          status: "pending",
          patch: null,
          updatedAt: null,
          builds: [],
        },
      }),
    );

    expect(html).toContain("특성 빌드 데이터 준비 중입니다. 주 2회 통계를 수집합니다.");
  });
});
