import { describe, expect, it } from "vitest";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import type { HeroWinRateResponse } from "@/app/api/stats/types";
import { buildMatchFeedbackPrompt, buildReplayFeedbackPrompt, type PlayerHeroRecords } from "./replay-feedback-prompt";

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
    { teamNumber: 2, result: "LOSE", members: [member("문영채", "Moon", "Ana")], bans: [] },
    {
      teamNumber: 1,
      result: "WIN",
      members: [member("김민행", "Foo", "Jaina"), member("이철수", "Bar", "Abathur")],
      bans: [{ banOrder: 1, hero: "Tracer" }],
    },
  ],
} as unknown as MatchHistoryGame;

const match = {
  id: "m1",
  teams: [
    { teamNumber: 1, leader: player("김민행", "Foo"), members: [player("김민행", "Foo"), player("이철수", "Bar")] },
    { teamNumber: 2, leader: player("문영채", "Moon"), members: [player("문영채", "Moon")] },
  ],
  games: [game],
} as unknown as MatchHistoryItem;

function stat(hero: string, totalGames: number, wins: number): HeroWinRateResponse {
  const losses = totalGames - wins;
  return { hero, totalGames, wins, losses, draws: 0, winRate: (wins / totalGames) * 100 } as HeroWinRateResponse;
}

const TWELVE_HEROES = ["Jaina", "Alarak", "Alexstrasza", "Ana", "Anduin", "Anubarak", "Artanis", "Arthas", "Auriel", "Azmodan", "Blaze", "Brightwing"];

// 판수 내림차순: 12, 11, ..., 1. 문영채는 11번째가 Tracer(이 판에서 밴됨).
const records: PlayerHeroRecords = {
  Foo: TWELVE_HEROES.map((hero, i) => stat(hero, 23 - i, 15 - i)),
  Moon: [...TWELVE_HEROES.slice(0, 10).map((hero, i) => stat(hero, 30 - i, 10)), stat("Tracer", 3, 2), stat("Chen", 1, 1)],
};

describe("buildReplayFeedbackPrompt", () => {
  const prompt = buildReplayFeedbackPrompt(match, game, records);

  it("선수별 영웅 전적을 판수 순 상위 10개로 넣는다", () => {
    expect(prompt).toContain("- 김민행 (민행팀): 제이나 23판 15승 8패, ");
    const fooLine = prompt.split("\n").find((line) => line.startsWith("- 김민행 (민행팀):")) ?? "";
    expect(fooLine.split(", ")).toHaveLength(10);
    expect(fooLine).not.toContain("블레이즈");
  });

  it("상위 10개 밖이라도 이 내전에서 밴·픽된 영웅은 덧붙인다", () => {
    const moonLine = prompt.split("\n").find((line) => line.startsWith("- 문영채 (영채팀):")) ?? "";
    expect(moonLine).toContain("트레이서 3판 2승 1패");
    expect(moonLine).not.toContain("첸");
  });

  it("전적 조회에 실패한 선수는 기록 없음과 구분해 조회 실패로 쓴다", () => {
    expect(prompt).toContain("- 이철수 (민행팀): 전적 조회 실패");
  });

  it("이전 판이 없는 선수는 기록 없음", () => {
    expect(buildReplayFeedbackPrompt(match, game, { ...records, Bar: [] })).toContain("- 이철수 (민행팀): 기록 없음");
  });

  it("밴픽 작성 방향에 저격밴 구분을 요청한다", () => {
    expect(prompt).toContain("저격밴");
  });

  it("판 하나 프롬프트는 밴픽 파일도 요구한다", () => {
    expect(prompt).toContain("`G2-하늘사원.md`");
    expect(prompt).toContain("`G2-하늘사원-밴픽.md`");
  });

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
    expect(buildReplayFeedbackPrompt(match, draw, {})).toContain("### 민행팀 (팀장 김민행) · 무승부");
  });
});

describe("buildMatchFeedbackPrompt", () => {
  const game1 = { ...game, id: "g0", gameNumber: 1, map: "TowersOfDoom" } as unknown as MatchHistoryGame;
  const day = { ...match, games: [game1, game] } as unknown as MatchHistoryItem;
  const prompt = buildMatchFeedbackPrompt(day, records);

  it("하루 전체 프롬프트는 판별 밴픽 파일과 총평.md를 요구한다", () => {
    expect(prompt).toContain("`G1-파멸의탑-밴픽.md`");
    expect(prompt).toContain("`G2-하늘사원-밴픽.md`");
    expect(prompt).toContain("`총평.md`");
  });

  it("선수별 영웅 전적은 한 번만 넣는다", () => {
    expect(prompt.split("- 김민행 (민행팀):")).toHaveLength(2);
  });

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
