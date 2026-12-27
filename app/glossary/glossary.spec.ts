import { describe, expect, it } from "vitest";
import { HOTS_TIP_ENTRIES, TIPS } from "@/app/api/hots-tip/tips";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import { GLOSSARY_COMPARISONS, GLOSSARY_ENTRIES, GLOSSARY_ENTRY_BY_ID, GLOSSARY_TAGS } from "./glossary-data";
import {
  extractChosung,
  formatDoorayShareText,
  formatEntryDeepLink,
  isChosungQuery,
  matchesTipEntry,
  searchAndSortGlossary,
  splitHighlightSegments,
} from "./glossary-search";

describe("glossary data integrity", () => {
  it("모든 용어 ID가 중복 없이 유일하다", () => {
    const ids = GLOSSARY_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("첫 내전 필수 12선이 정확히 12개 존재한다", () => {
    const essentials = GLOSSARY_ENTRIES.filter((entry) => entry.level === "essential");
    expect(essentials).toHaveLength(12);
  });

  it("모든 태그에 최소 3개 이상의 용어가 분류되어 있다", () => {
    for (const tag of GLOSSARY_TAGS) {
      const count = GLOSSARY_ENTRIES.filter((entry) => entry.tags.includes(tag)).length;
      expect(count, `태그 '${tag}' 항목 수`).toBeGreaterThanOrEqual(3);
    }
  });

  it("relatedIds, relatedHeroes, relatedMaps 참조가 모두 유효하다", () => {
    for (const entry of GLOSSARY_ENTRIES) {
      for (const relatedId of entry.relatedIds ?? []) {
        expect(GLOSSARY_ENTRY_BY_ID.has(relatedId), `${entry.id} -> ${relatedId}`).toBe(true);
        expect(relatedId).not.toBe(entry.id);
      }
      for (const hero of entry.relatedHeroes ?? []) {
        expect(HERO_CATALOG[hero], `${entry.id} -> hero ${hero}`).toBeDefined();
      }
      for (const map of entry.relatedMaps ?? []) {
        expect(MAP_CATALOG[map], `${entry.id} -> map ${map}`).toBeDefined();
      }
    }
  });

  it("요새(fort) 설명에 3웨이브마다 투석기 생성 사실이 반영되어 있다", () => {
    const fort = GLOSSARY_ENTRY_BY_ID.get("fort");
    expect(fort).toBeDefined();
    expect(fort?.description).toContain("3웨이브");
    expect(fort?.description).not.toContain("나오지 않음");
  });

  it("VS 비교 카드와 실전 팁 60선의 용어/영웅/전장 참조가 모두 유효하다", () => {
    expect(HOTS_TIP_ENTRIES).toHaveLength(60);
    expect(TIPS).toHaveLength(60);

    const tipIds = new Set(HOTS_TIP_ENTRIES.map((tip) => tip.id));
    expect(tipIds.size).toBe(60);

    for (const tip of HOTS_TIP_ENTRIES) {
      expect(tip.glossaryIds.length, `tip ${tip.id} has glossaryIds`).toBeGreaterThan(0);
      for (const glossaryId of tip.glossaryIds) {
        expect(GLOSSARY_ENTRY_BY_ID.has(glossaryId), `tip ${tip.id} -> ${glossaryId}`).toBe(true);
      }
      for (const hero of tip.heroes ?? []) {
        expect(HERO_CATALOG[hero], `tip ${tip.id} -> hero ${hero}`).toBeDefined();
      }
      for (const map of tip.maps ?? []) {
        expect(MAP_CATALOG[map], `tip ${tip.id} -> map ${map}`).toBeDefined();
      }
    }

    for (const comparison of GLOSSARY_COMPARISONS) {
      for (const entryId of comparison.relatedEntryIds) {
        expect(GLOSSARY_ENTRY_BY_ID.has(entryId), `vs ${comparison.id} -> ${entryId}`).toBe(true);
      }
      for (const tipId of comparison.relatedTipIds ?? []) {
        expect(tipIds.has(tipId), `vs ${comparison.id} -> tip ${tipId}`).toBe(true);
      }
    }
  });
});

describe("glossary search, chosung, LoL equivalents, and sharing", () => {
  it("한글 초성을 정확히 추출하고 초성 쿼리를 판별한다", () => {
    expect(extractChosung("줄건줘")).toBe("ㅈㄱㅈ");
    expect(extractChosung("라닦")).toBe("ㄹㄷ");
    expect(extractChosung("공성 캠프")).toBe("ㄱㅅ ㅋㅍ");
    expect(isChosungQuery("ㅈㄱㅈ")).toBe(true);
    expect(isChosungQuery("줄건줘")).toBe(false);
    expect(isChosungQuery("cc")).toBe(false);
  });

  it("검색창 placeholder 예시 키워드가 모두 본 용어를 최상단으로 매칭한다", () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ["로테", "rotation"],
      ["소크", "soak"],
      ["오브", "objective"],
      ["CC", "cc"],
      ["필", "peel"],
      ["ㅈㄱㅈ", "give"],
      ["존야", "stasis"],
    ];

    for (const [query, expectedTopId] of cases) {
      const results = searchAndSortGlossary(GLOSSARY_ENTRIES, query, "priority");
      expect(results.length, `query '${query}'`).toBeGreaterThan(0);
      expect(results[0]?.entry.id, `query '${query}' top result`).toBe(expectedTopId);
    }
  });

  it("초성 검색으로 주요 내전 용어를 바로 찾는다", () => {
    expect(searchAndSortGlossary(GLOSSARY_ENTRIES, "ㅈㄱㅈ", "priority")[0]?.entry.id).toBe("give");
    expect(searchAndSortGlossary(GLOSSARY_ENTRIES, "ㅌㅅㅊ", "priority")[0]?.entry.id).toBe("talent_gap");
    expect(searchAndSortGlossary(GLOSSARY_ENTRIES, "ㄹㄷ", "priority").some((r) => r.entry.id === "soak")).toBe(true);
    expect(searchAndSortGlossary(GLOSSARY_ENTRIES, "ㄱㅋ", "priority").some((r) => r.entry.id === "siege_camp")).toBe(
      true,
    );
  });

  it("롤 용어로 검색하면 대응 히오스 용어를 롤 용어 매칭으로 반환한다", () => {
    const zhonya = searchAndSortGlossary(GLOSSARY_ENTRIES, "존야", "priority")[0];
    expect(zhonya?.entry.id).toBe("stasis");

    const ward = searchAndSortGlossary(GLOSSARY_ENTRIES, "와드", "priority")[0];
    expect(ward?.entry.id).toBe("vision");
    expect(ward?.matchReason).toBe("롤 용어");

    const inhibitor = searchAndSortGlossary(GLOSSARY_ENTRIES, "억제기", "priority")[0];
    expect(inhibitor?.entry.id).toBe("keep");
  });

  it("필수순 정렬은 첫 내전 필수 12선을 가장 앞에 배치한다", () => {
    const results = searchAndSortGlossary(GLOSSARY_ENTRIES, "", "priority");
    const firstTwelveLevels = results.slice(0, 12).map((item) => item.entry.level);
    expect(firstTwelveLevels.every((level) => level === "essential")).toBe(true);
  });

  it("실전 팁 검색이 영웅명·전장명·초성을 모두 지원한다", () => {
    const armorTips = HOTS_TIP_ENTRIES.filter((tip) => matchesTipEntry(tip, "방어력"));
    expect(armorTips.length).toBeGreaterThanOrEqual(4);

    const volskayaTips = HOTS_TIP_ENTRIES.filter((tip) => matchesTipEntry(tip, "볼스카야"));
    expect(volskayaTips.length).toBeGreaterThanOrEqual(3);

    const chosungTips = HOTS_TIP_ENTRIES.filter((tip) => matchesTipEntry(tip, "ㅌㅅㄱ"));
    expect(chosungTips.some((tip) => tip.id === "tip-fort-keep-catapults")).toBe(true);
  });

  it("두레이 1줄 요약과 딥링크를 일관된 포맷으로 생성한다", () => {
    const give = GLOSSARY_ENTRY_BY_ID.get("give")!;
    const shareText = formatDoorayShareText(give, "https://hots.example.com");
    expect(shareText).toContain("[줄건줘]");
    expect(shareText).toContain("https://hots.example.com/glossary#give");
    expect(formatEntryDeepLink("give", "https://hots.example.com/")).toBe("https://hots.example.com/glossary#give");
  });

  it("검색어 하이라이트 세그먼트를 안전하게 분리한다", () => {
    const segments = splitHighlightSegments("9대10 특성차야, 빼자", "특성차");
    expect(segments).toEqual([
      { text: "9대10 ", highlighted: false },
      { text: "특성차", highlighted: true },
      { text: "야, 빼자", highlighted: false },
    ]);
  });
});
