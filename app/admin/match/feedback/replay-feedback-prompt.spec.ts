import { describe, expect, it } from "vitest";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { buildMatchFeedbackPrompt, buildReplayFeedbackPrompt } from "./replay-feedback-prompt";

function player(name: string, nickname: string) {
  return { id: nickname, name, nickname };
}

function member(name: string, nickname: string, hero: string) {
  return { player: player(name, nickname), hero };
}

const game = {
  id: "g1",
  gameNumber: 2,
  gameLength: 1100,
  map: "SkyTemple",
  winnerTeamNumber: 1,
  teams: [
    { teamNumber: 2, result: "LOSE", members: [member("문영채", "Moon", "Ana")] },
    { teamNumber: 1, result: "WIN", members: [member("김민행", "Foo", "Jaina"), member("이철수", "Bar", "Abathur")] },
  ],
} as unknown as MatchHistoryGame;

const match = {
  id: "m1",
  teams: [
    { teamNumber: 1, leader: player("김민행", "Foo"), members: [] },
    { teamNumber: 2, leader: player("문영채", "Moon"), members: [] },
  ],
  games: [game],
} as unknown as MatchHistoryItem;

describe("buildReplayFeedbackPrompt", () => {
  const prompt = buildReplayFeedbackPrompt(match, game);

  it("팀을 팀장 이름으로 부르고 1팀/2팀 규칙은 넣지 않는다", () => {
    expect(prompt).toContain("### 민행팀 (팀장 김민행) · 승");
    expect(prompt).toContain("### 영채팀 (팀장 문영채) · 패");
    expect(prompt).not.toContain("0이면 1팀");
    // 1팀이 먼저 나온다
    expect(prompt.indexOf("### 민행팀")).toBeLessThan(prompt.indexOf("### 영채팀"));
  });

  it("선수를 실명·게임 닉네임·영웅(한글+영문)으로 나열한다", () => {
    expect(prompt).toContain("| 김민행 | Foo | 제이나 (Jaina) |");
    expect(prompt).toContain("| 문영채 | Moon | 아나 (Ana) |");
  });

  it("전장과 판 번호를 넣고 raw JSON 안내로 끝난다", () => {
    expect(prompt).toContain("G2 · 하늘 사원");
    expect(prompt.trimEnd().endsWith("미니언과 소환물 이벤트는 제거함).")).toBe(true);
  });

  it("무승부는 무승부로 표기한다", () => {
    const draw = {
      ...game,
      winnerTeamNumber: null,
      teams: game.teams.map((team) => ({ ...team, result: "DRAW" })),
    } as unknown as MatchHistoryGame;
    expect(buildReplayFeedbackPrompt(match, draw)).toContain("### 민행팀 (팀장 김민행) · 무승부");
  });
});

describe("buildMatchFeedbackPrompt", () => {
  const game1 = { ...game, id: "g0", gameNumber: 1, map: "TowersOfDoom" } as unknown as MatchHistoryGame;
  const day = { ...match, games: [game1, game] } as unknown as MatchHistoryItem;
  const prompt = buildMatchFeedbackPrompt(day);

  it("판마다 서브에이전트로 나눠 판별 md 파일을 달라고 한다", () => {
    expect(prompt).toContain("파일 2개");
    expect(prompt).toContain("서브에이전트");
    expect(prompt).toContain("`G1-파멸의탑.md`");
    expect(prompt).toContain("`G2-하늘사원.md`");
  });

  it("판마다 명단을 판 순서대로 넣는다", () => {
    expect(prompt.indexOf("## G1 · 파멸의 탑")).toBeGreaterThan(-1);
    expect(prompt.indexOf("## G1 · 파멸의 탑")).toBeLessThan(prompt.indexOf("## G2 · 하늘 사원"));
    expect(prompt.split("| 김민행 | Foo | 제이나 (Jaina) |")).toHaveLength(3);
  });

  it("팀 이름 규칙은 한 번만 넣는다", () => {
    expect(prompt.split("부르지 마.")).toHaveLength(2);
    expect(prompt).toContain("민행팀, 영채팀");
  });
});
