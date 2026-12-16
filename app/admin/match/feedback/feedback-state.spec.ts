import { describe, expect, it } from "vitest";
import type { MatchFeedback } from "@/domain/hots/types/match-contract";
import { applySavedText, savedTextOf } from "./feedback-state";

const feedback: MatchFeedback = {
  summary: "총평",
  games: { g1: { feedback: "경기", draftFeedback: "밴픽" }, g2: { draftFeedback: "밴픽2" } },
};

describe("savedTextOf", () => {
  it("종류별로 저장된 본문을 고른다", () => {
    expect(savedTextOf(feedback, "summary", "g1")).toBe("총평");
    expect(savedTextOf(feedback, "game", "g1")).toBe("경기");
    expect(savedTextOf(feedback, "draft", "g1")).toBe("밴픽");
  });

  it("없으면 빈 문자열", () => {
    expect(savedTextOf(feedback, "game", "g2")).toBe("");
    expect(savedTextOf(null, "summary", "g1")).toBe("");
    expect(savedTextOf({ summary: null, games: {} }, "summary", "")).toBe("");
  });
});

describe("applySavedText", () => {
  it("총평을 바꾼다", () => {
    expect(applySavedText(feedback, "summary", null, "새 총평").summary).toBe("새 총평");
  });

  it("판의 한 칸만 바꾸고 다른 칸은 둔다", () => {
    const next = applySavedText(feedback, "game", "g2", "경기2");
    expect(next.games.g2).toEqual({ feedback: "경기2", draftFeedback: "밴픽2" });
    expect(next.games.g1).toBe(feedback.games.g1);
  });

  it("null이면 칸을 지우고, 빈 판은 games에서 뺀다", () => {
    const next = applySavedText(feedback, "draft", "g2", null);
    expect(next.games.g2).toBeUndefined();
    expect(applySavedText(feedback, "draft", "g1", null).games.g1).toEqual({ feedback: "경기" });
  });
});
