import { describe, expect, it } from "vitest";
import { isCustomFeedbackBlockLanguage, parseCustomFeedbackBlock } from "./parse-blocks";

describe("isCustomFeedbackBlockLanguage", () => {
  it("지원하는 커스텀 블록 언어만 허용한다", () => {
    expect(isCustomFeedbackBlockLanguage("timeline")).toBe(true);
    expect(isCustomFeedbackBlockLanguage("compare")).toBe(true);
    expect(isCustomFeedbackBlockLanguage("players")).toBe(true);
    expect(isCustomFeedbackBlockLanguage("TIMELINE")).toBe(true);
    expect(isCustomFeedbackBlockLanguage("json")).toBe(false);
    expect(isCustomFeedbackBlockLanguage("ts")).toBe(false);
  });
});

describe("parseCustomFeedbackBlock - timeline", () => {
  it("유효한 timeline JSON과 팀 이름 매핑을 파싱한다", () => {
    const raw = JSON.stringify([
      { time: "03:45", team: "민행팀", tag: "승부처", title: "첫 제단 한타 대승", detail: "10레벨 선점" },
      { time: "14:20", team: 2, summary: "우두머리 스틸" },
      { level: "Lv16", team: "민행팀", title: "후반 한타 승리" },
    ]);

    const result = parseCustomFeedbackBlock("timeline", raw, { 1: "민행팀", 2: "영채팀" });
    expect(result).toEqual({
      ok: true,
      block: {
        kind: "timeline",
        items: [
          { time: "03:45", team: 1, tag: "승부처", title: "첫 제단 한타 대승", detail: "10레벨 선점" },
          { time: "14:20", team: 2, title: "우두머리 스틸" },
          { time: "Lv16", team: 1, title: "후반 한타 승리" },
        ],
      },
    });
  });

  it("깨진 JSON이나 필수 필드 누락 시 실패를 반환한다", () => {
    expect(parseCustomFeedbackBlock("timeline", "{ broken").ok).toBe(false);
    expect(parseCustomFeedbackBlock("timeline", "[]").ok).toBe(false);
    expect(parseCustomFeedbackBlock("timeline", JSON.stringify([{ time: "01:00" }])).ok).toBe(false);
  });
});

describe("parseCustomFeedbackBlock - compare", () => {
  it("metrics 객체와 직접 배열 모두 파싱한다", () => {
    const raw = JSON.stringify({
      metrics: [
        { label: "한타력", team1: 4, team2: 3, note: "광역 CC 우위" },
        { label: "라인클리어", team1: 2, team2: 5 },
      ],
    });

    const result = parseCustomFeedbackBlock("compare", raw);
    expect(result).toEqual({
      ok: true,
      block: {
        kind: "compare",
        metrics: [
          { label: "한타력", team1: 4, team2: 3, max: 5, note: "광역 CC 우위" },
          { label: "라인클리어", team1: 2, team2: 5, max: 5 },
        ],
      },
    });

    const arrayResult = parseCustomFeedbackBlock("compare", JSON.stringify([{ label: "유지력", team1: 3, team2: 4 }]));
    expect(arrayResult.ok).toBe(true);
  });

  it("숫자 점수가 빠지면 실패를 반환한다", () => {
    expect(parseCustomFeedbackBlock("compare", JSON.stringify([{ label: "한타력", team1: "높음", team2: 3 }])).ok).toBe(
      false,
    );
  });
});

describe("parseCustomFeedbackBlock - players", () => {
  it("한글/영문 영웅명을 HERO_CATALOG에 매칭하고 문자열·배열 피드백을 모두 허용한다", () => {
    const raw = JSON.stringify([
      { name: "홍길동", hero: "요한나", team: 1, good: ["시야 장악"], improve: ["궁 타이밍"] },
      { name: "문영채", hero: "Ana", team: "영채팀", good: "수면총 적중률 우수" },
    ]);

    const result = parseCustomFeedbackBlock("players", raw, { 1: "민행팀", 2: "영채팀" });
    expect(result).toEqual({
      ok: true,
      block: {
        kind: "players",
        items: [
          {
            name: "홍길동",
            hero: "Johanna",
            heroLabel: "요한나",
            team: 1,
            good: ["시야 장악"],
            improve: ["궁 타이밍"],
          },
          { name: "문영채", hero: "Ana", heroLabel: "아나", team: 2, good: ["수면총 적중률 우수"], improve: [] },
        ],
      },
    });
  });

  it("good/improve가 모두 비어 있으면 실패를 반환한다", () => {
    const raw = JSON.stringify([{ name: "홍길동", hero: "요한나" }]);
    expect(parseCustomFeedbackBlock("players", raw).ok).toBe(false);
  });
});
