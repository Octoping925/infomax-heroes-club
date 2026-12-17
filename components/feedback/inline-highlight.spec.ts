import { describe, expect, it } from "vitest";
import { tokenizeFeedbackInline } from "./inline-highlight";

describe("tokenizeFeedbackInline", () => {
  it("영웅명·팀명·경기 시간을 각각 토큰으로 분리한다", () => {
    const tokens = tokenizeFeedbackInline("04:15 민행팀의 제이나가 영채팀 아나를 잡았다.", {
      teamNames: { 1: "민행팀", 2: "영채팀" },
    });

    expect(tokens).toEqual([
      { kind: "time", value: "04:15" },
      { kind: "text", value: " " },
      { kind: "team", value: "민행팀", teamNumber: 1 },
      { kind: "text", value: "의 " },
      { kind: "hero", value: "제이나", hero: "Jaina" },
      { kind: "text", value: "가 " },
      { kind: "team", value: "영채팀", teamNumber: 2 },
      { kind: "text", value: " " },
      { kind: "hero", value: "아나", hero: "Ana" },
      { kind: "text", value: "를 잡았다." },
    ]);
  });

  it("일반 한국어 단어 일부에 포함된 짧은 영웅명은 오매칭하지 않는다", () => {
    const text = "한 줄 총평: 초반 30초에 메이지 조합이 갈렸다. 아나운서 멘트와 발라버렸다 표현은 하나만 쓴다.";
    const tokens = tokenizeFeedbackInline(text);
    expect(tokens).toEqual([{ kind: "text", value: text }]);
  });

  it("1글자 영웅명은 괄호 표기이거나 activeHeroes에 포함된 경우에만 매칭한다", () => {
    expect(tokenizeFeedbackInline("문영채 (첸) 활약")).toEqual([
      { kind: "text", value: "문영채 (" },
      { kind: "hero", value: "첸", hero: "Chen" },
      { kind: "text", value: ") 활약" },
    ]);

    expect(tokenizeFeedbackInline("첸이 앞라인을 버텼다")).toEqual([
      { kind: "text", value: "첸이 앞라인을 버텼다" },
    ]);

    expect(tokenizeFeedbackInline("첸이 앞라인을 버텼다", { activeHeroes: new Set(["Chen"]) })).toEqual([
      { kind: "hero", value: "첸", hero: "Chen" },
      { kind: "text", value: "이 앞라인을 버텼다" },
    ]);
  });

  it("긴 영웅명을 우선 매칭한다(줄진 vs 줄, 정예 타우렌 족장, D.Va)", () => {
    const tokens = tokenizeFeedbackInline("줄진과 정예 타우렌 족장, D.Va 픽");
    expect(tokens.filter((t) => t.kind === "hero")).toEqual([
      { kind: "hero", value: "줄진", hero: "Zuljin" },
      { kind: "hero", value: "정예 타우렌 족장", hero: "ETC" },
      { kind: "hero", value: "D.Va", hero: "DVa" },
    ]);
  });

  it("스코어(2:1)나 잘못된 시각(99:99, 1:2:3)은 시간으로 매칭하지 않는다", () => {
    expect(tokenizeFeedbackInline("스코어 2:1, 시각 99:99, 비율 1:2:3")).toEqual([
      { kind: "text", value: "스코어 2:1, 시각 99:99, 비율 1:2:3" },
    ]);

    const rangeTokens = tokenizeFeedbackInline("04:15~05:10 구간");
    expect(rangeTokens.filter((t) => t.kind === "time")).toEqual([
      { kind: "time", value: "04:15" },
      { kind: "time", value: "05:10" },
    ]);
  });
});
