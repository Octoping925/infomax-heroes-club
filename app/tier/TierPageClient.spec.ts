import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TierPageClient, parsePageResult } from "./TierPageClient";

describe("TierPageClient", () => {
  it("renders the tab navigation with hero tier active by default", () => {
    const html = renderToStaticMarkup(createElement(TierPageClient));
    expect(html).toContain('role="tablist"');
    expect(html).toContain('id="tier-tab-list"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('id="tier-tab-hero"');
    expect(html).toContain("영웅 티어");
    expect(html).toContain("영웅 상세");
    expect(html).toContain("영웅 티어리스트");
    expect(html).toContain("모드 · 리그");
    expect(html).toContain("폭풍 리그 · 전체");
    expect(html).toContain("폭풍 리그 · 플래티넘 이상");
    expect(html).toContain("빠른 대전");
    expect(html).toContain('<option value="ALL" selected="">전체 맵</option>');
    expect(html).toContain("맵");
    expect(html).toContain("티어별 점수");
    // 영웅 상세 패널은 탭을 전환해야 표시된다.
    expect(html).not.toContain('id="tier-panel-hero"');
  });

  it("renders the hero detail tab empty state when no hero is selected", () => {
    const html = renderToStaticMarkup(createElement(TierPageClient, { initialTab: "hero" }));
    expect(html).toContain('id="tier-panel-hero"');
    expect(html).toContain("영웅 상세 조건");
    expect(html).toContain("영웅 티어에서 고르기");
    expect(html).not.toContain('id="tier-panel-list"');
  });

  it("renders the selected hero badge, summary header, map ranking, and talent builds section in order", () => {
    const html = renderToStaticMarkup(createElement(TierPageClient, { initialTab: "hero", initialHero: "Abathur" }));
    expect(html).toContain('id="tier-panel-hero"');
    expect(html).toContain("아바투르");
    expect(html).toContain("맵별 순위");
    expect(html).toContain("특성 빌드 순위");
    expect(html.indexOf("맵별 순위")).toBeLessThan(html.indexOf("특성 빌드 순위"));
    expect(html).toContain("서브딜러");
    expect(html).toContain("← 영웅 티어 보기");
  });
});

describe("parsePageResult", () => {
  it("rejects an incomplete server error instead of passing it to the table renderer", () => {
    expect(() => parsePageResult(502, { status: "error", error: "DB unavailable" })).toThrow("DB unavailable");
    expect(() => parsePageResult(200, { status: "ready" })).toThrow("티어 정보 형식");
  });
});
