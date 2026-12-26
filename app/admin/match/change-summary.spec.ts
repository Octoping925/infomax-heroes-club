import { describe, expect, it } from "vitest";
import { diffFields, formatChangeMessage } from "./change-summary";

describe("diffFields", () => {
  it("바뀐 필드만 라벨과 함께 돌려준다", () => {
    const before = { m1: { hero: "Ana", dmg: 0 }, m2: { hero: "Uther", dmg: 10 } };
    const after = { m1: { hero: "Ana", dmg: 32000 }, m2: { hero: "Rehgar", dmg: 10 } };
    expect(diffFields(before, after, (id, field) => `${id}.${field}`)).toEqual([
      { label: "m1.dmg", from: "0", to: "32000" },
      { label: "m2.hero", from: "Uther", to: "Rehgar" },
    ]);
  });

  it("값 포맷터를 적용하고 비어 있는 값은 '-'로 보여준다", () => {
    expect(
      diffFields(
        { t: { ban: null } },
        { t: { ban: "Ana" } },
        () => "밴",
        (value) => (value === "Ana" ? "아나" : String(value)),
      ),
    ).toEqual([{ label: "밴", from: "-", to: "아나" }]);
  });
});

describe("formatChangeMessage", () => {
  it("변경이 없으면 null", () => {
    expect(formatChangeMessage([])).toBeNull();
  });

  it("최대 줄 수를 넘으면 나머지 건수를 표시한다", () => {
    const changes = Array.from({ length: 4 }, (_, i) => ({ label: `L${i}`, from: "a", to: "b" }));
    expect(formatChangeMessage(changes, 2)).toEqual({
      title: "변경 4건을 저장할까요?",
      description: "- L0: a → b\n- L1: a → b\n…외 2건",
    });
  });
});
