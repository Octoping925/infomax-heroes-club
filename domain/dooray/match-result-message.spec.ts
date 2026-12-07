import { describe, expect, it } from "vitest";
import { buildDoorayMatchResultMessage, type MatchResultSummary } from "./match-result-message";

const summary: MatchResultSummary = {
  type: "LUNCH",
  playedAt: "2026-12-07",
  winnerTeamNumber: 1,
  teams: [
    { teamNumber: 1, leaderNickname: "alpha", memberNicknames: ["alpha", "beta"] },
    { teamNumber: 2, leaderNickname: "gamma", memberNicknames: ["gamma", "delta"] },
  ],
  games: [
    { gameNumber: 1, mapName: "용의 둥지", gameLength: 1112, winnerTeamNumber: 1 },
    { gameNumber: 2, mapName: "하늘 사원", gameLength: 0, winnerTeamNumber: 2 },
    { gameNumber: 3, mapName: "저주받은 골짜기", gameLength: 905, winnerTeamNumber: 1 },
  ],
  topTakedowns: { nickname: "beta", takedowns: 42 },
};

describe("buildDoorayMatchResultMessage", () => {
  it("승리 팀, 스코어, 경기별 결과와 링크를 담는다", () => {
    const message = buildDoorayMatchResultMessage(summary, "https://example.com/match-history");

    expect(message.text).toBe("🏆 **2026-12-07 점심 내전 결과: 1팀(👑alpha) 승** (2 : 1)");
    expect(message.attachments?.[0]).toEqual({
      fields: [
        { title: "1팀 (2승)", value: "👑alpha, beta", short: true },
        { title: "2팀 (1승)", value: "👑gamma, delta", short: true },
      ],
    });
    expect(message.attachments?.[1]).toMatchObject({
      text:
        "1경기 · 용의 둥지 · 1팀 승 · 18:32\n2경기 · 하늘 사원 · 2팀 승 · -\n3경기 · 저주받은 골짜기 · 1팀 승 · 15:05\n\n" +
        "🔥 최다 킬관여: beta (42)\n📊 전적 보기: https://example.com/match-history",
    });
  });

  it("무승부 내전을 표시한다", () => {
    const message = buildDoorayMatchResultMessage(
      { ...summary, winnerTeamNumber: null, topTakedowns: null },
      "https://example.com",
    );
    expect(message.text).toContain("결과: 무승부");
  });
});
