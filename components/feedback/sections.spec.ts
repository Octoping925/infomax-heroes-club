import { describe, expect, it } from "vitest";
import { slugifySectionHeading, splitMarkdownSections } from "./sections";

describe("splitMarkdownSections", () => {
  it("H2가 없으면 단일 인트로 섹션으로 반환한다", () => {
    const result = splitMarkdownSections("# 제목\n\n본문 내용");
    expect(result).toEqual([{ id: null, title: null, body: "# 제목\n\n본문 내용" }]);
  });

  it("인트로와 여러 H2 섹션을 순서대로 분리한다", () => {
    const md = [
      "> 한 줄 총평입니다.",
      "",
      "## 1. 경기 요약",
      "요약 본문",
      "",
      "## 2. 경기 흐름",
      "흐름 본문",
      "",
      "## 3. 선수별 피드백",
      "선수 본문",
    ].join("\n");

    const result = splitMarkdownSections(md);
    expect(result).toHaveLength(4);
    expect(result[0]).toEqual({ id: null, title: null, body: "> 한 줄 총평입니다." });
    expect(result[1]).toEqual({ id: "fb-1-경기-요약", title: "1. 경기 요약", body: "요약 본문" });
    expect(result[2]).toEqual({ id: "fb-2-경기-흐름", title: "2. 경기 흐름", body: "흐름 본문" });
    expect(result[3]).toEqual({ id: "fb-3-선수별-피드백", title: "3. 선수별 피드백", body: "선수 본문" });
  });

  it("펜스 코드블록 안의 ## 줄은 섹션으로 나누지 않는다", () => {
    const md = [
      "## 섹션 1",
      "```markdown",
      "## 코드블록 내부 제목",
      "```",
      "이어지는 본문",
      "## 섹션 2",
      "두 번째 본문",
    ].join("\n");

    const result = splitMarkdownSections(md);
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe("섹션 1");
    expect(result[0].body).toContain("## 코드블록 내부 제목");
    expect(result[0].body).toContain("이어지는 본문");
    expect(result[1].title).toBe("섹션 2");
  });

  it("동일한 H2 제목이 반복되면 고유한 앵커 id를 붙인다", () => {
    const md = "## 요약\n첫 번째\n## 요약\n두 번째\n## 요약\n세 번째";
    const result = splitMarkdownSections(md);
    expect(result.map((s) => s.id)).toEqual(["fb-요약", "fb-요약-2", "fb-요약-3"]);
  });

  it("H2 앞의 공백만 있는 인트로는 생략하고, 제목의 인라인 마크다운을 정리한다", () => {
    const md = "\n\n## **핵심** `요약` ##\n내용";
    const result = splitMarkdownSections(md);
    expect(result).toEqual([{ id: "fb-핵심-요약", title: "핵심 요약", body: "내용" }]);
  });
});

describe("slugifySectionHeading", () => {
  it("특수문자만 있는 제목은 폴백 인덱스를 사용한다", () => {
    expect(slugifySectionHeading("!!!", 2)).toBe("fb-section-2");
  });
});
