import { describe, expect, it } from "vitest";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import type { HeroWinRateResponse } from "@/app/api/stats/types";
import {
  buildDraftFeedbackPrompt,
  buildMatchDraftFeedbackPrompt,
  buildMatchFeedbackPrompt,
  buildReplayFeedbackPrompt,
  type PlayerHeroRecords,
} from "./replay-feedback-prompt";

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

// G1: 영채팀이 이기고, 민행팀이 첸을 밴했다.
const game1 = {
  ...game,
  id: "g0",
  gameNumber: 1,
  map: "TowersOfDoom",
  winnerTeamNumber: 2,
  teams: [
    {
      teamNumber: 1,
      result: "LOSE",
      members: [member("김민행", "Foo", "Alarak"), member("이철수", "Bar", "Abathur")],
      bans: [{ banOrder: 1, hero: "Chen" }],
    },
    { teamNumber: 2, result: "WIN", members: [member("문영채", "Moon", "Ana")], bans: [] },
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

const day = { ...match, games: [game1, game] } as unknown as MatchHistoryItem;

function stat(hero: string, totalGames: number, wins: number): HeroWinRateResponse {
  const losses = totalGames - wins;
  return { hero, totalGames, wins, losses, draws: 0, winRate: (wins / totalGames) * 100 } as HeroWinRateResponse;
}

const TWELVE_HEROES = [
  "Jaina",
  "Alarak",
  "Alexstrasza",
  "Ana",
  "Anduin",
  "Anubarak",
  "Artanis",
  "Arthas",
  "Auriel",
  "Azmodan",
  "Blaze",
  "Brightwing",
];

// 판수 내림차순: 12, 11, ..., 1. 문영채는 11번째가 Tracer(G2에서 밴됨).
const records: PlayerHeroRecords = {
  Foo: TWELVE_HEROES.map((hero, i) => stat(hero, 23 - i, 15 - i)),
  Moon: [
    ...TWELVE_HEROES.slice(0, 10).map((hero, i) => stat(hero, 30 - i, 10)),
    stat("Tracer", 3, 2),
    stat("Chen", 1, 1),
  ],
};

function lineOf(prompt: string, prefix: string): string {
  return prompt.split("\n").find((line) => line.startsWith(prefix)) ?? "";
}

describe("buildReplayFeedbackPrompt (경기, 판 하나)", () => {
  const prompt = buildReplayFeedbackPrompt(match, game);

  it("팀을 팀장 이름으로 부르고 1팀/2팀 규칙은 넣지 않는다", () => {
    expect(prompt).toContain("### 민행팀 (팀장 김민행) · 승");
    expect(prompt).toContain("### 영채팀 (팀장 문영채) · 패");
    expect(prompt).not.toContain("0이면 1팀");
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

  it("경기 피드백 파일만 요구하고 밴픽·선수 전적은 넣지 않는다", () => {
    expect(prompt).toContain("`G2-하늘사원.md`");
    expect(prompt).not.toContain("-밴픽.md");
    expect(prompt).not.toContain("저격밴");
    expect(prompt).not.toContain("선수별 영웅 전적");
  });

  it("가독성 포맷 규칙(인용구·볼드 선두·표·레벨 중심 시점)과 시각화 블록(timeline·players)을 안내한다", () => {
    expect(prompt).toContain("인용구(`>`)");
    expect(prompt).toContain("2문장 이내");
    expect(prompt).toContain("마크다운 표");
    expect(prompt).toContain("단순 명단 나열은 생략");
    expect(prompt).toContain("초 단위 시각");
    expect(prompt).toContain('"time": "Lv7"');
    expect(prompt).toContain("```timeline");
    expect(prompt).toContain("```players");
  });

  it("미리 정한 경기 평가 지표와 데이터에 없는 지표 금지를 넣는다", () => {
    expect(prompt).not.toContain("세계적인");
    expect(prompt).toContain("## 평가 지표");
    expect(prompt).toContain("2~3개를 골라");
    expect(prompt).toContain("데이터에 없는 지표는 평가하지 마");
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

describe("buildMatchFeedbackPrompt (경기, 하루 전체 + 총평)", () => {
  const prompt = buildMatchFeedbackPrompt(day);

  it("판마다 서브에이전트로 나눠 판별 md 파일을 달라고 한다", () => {
    expect(prompt).toContain("파일 2개");
    expect(prompt).toContain("서브에이전트");
    expect(prompt).toContain("`G1-파멸의탑.md`");
    expect(prompt).toContain("`G2-하늘사원.md`");
  });

  it("판별 분석이 끝나면 총평.md를 쓰게 한다", () => {
    expect(prompt).toContain("`총평.md`");
  });

  it("밴픽 파일과 선수 전적은 넣지 않는다", () => {
    expect(prompt).not.toContain("-밴픽.md");
    expect(prompt).not.toContain("선수별 영웅 전적");
  });

  it("판마다 명단을 판 순서대로 넣는다", () => {
    expect(prompt.indexOf("## G1 · 파멸의 탑")).toBeGreaterThan(-1);
    expect(prompt.indexOf("## G1 · 파멸의 탑")).toBeLessThan(prompt.indexOf("## G2 · 하늘 사원"));
    expect(prompt.split("| 김민행 | Foo | 제이나 (Jaina) |")).toHaveLength(2);
  });

  it("팀 이름 규칙은 한 번만 넣는다", () => {
    expect(prompt.split("부르지 마.")).toHaveLength(2);
    expect(prompt).toContain("민행팀, 영채팀");
  });
});

describe("buildDraftFeedbackPrompt (밴픽, 판 하나)", () => {
  const prompt = buildDraftFeedbackPrompt(day, game, records);

  it("밴픽 파일만 요구한다", () => {
    expect(prompt).toContain("`G2-하늘사원-밴픽.md`");
    expect(prompt).not.toContain("`G2-하늘사원.md`");
  });

  it("이 판의 명단을 넣는다", () => {
    expect(prompt).toContain("| 김민행 | Foo | 제이나 (Jaina) |");
  });

  it("미리 정한 밴픽 평가 지표와 고정된 compare 항목을 넣는다", () => {
    expect(prompt).not.toContain("세계적인");
    expect(prompt).toContain("## 밴픽 평가 지표");
    expect(prompt).toContain("4. 강해지는 시점");
    expect(prompt).toContain("7. 실행 난이도");
    expect(prompt).toContain(
      "`운영`, `전장 궁합`, `한타력`, `초반 주도권`, `후반 강함`, `상성 우위`, `숙련도`, `쉬운 운용`",
    );
  });

  it("리플레이 속 밴픽 이벤트의 위치와 읽는 법을 알려준다", () => {
    expect(prompt).toContain("NNet.Replay.Tracker.SHeroBannedEvent");
    expect(prompt).toContain("NNet.Replay.Tracker.SHeroPickedEvent");
    expect(prompt).toContain("`m_controllingPlayer`는 `details.m_playerList`의 순번(0부터)");
    expect(prompt).toContain("`m_controllingTeam`은 `m_teamId + 1`");
  });

  it("선수별 영웅 전적을 판수 순 상위 10개로 넣는다", () => {
    expect(prompt).toContain("- 김민행 (민행팀): 제이나 23판 15승 8패, ");
    const fooLine = lineOf(prompt, "- 김민행 (민행팀):");
    expect(fooLine.split(", ")).toHaveLength(10);
    expect(fooLine).not.toContain("블레이즈");
  });

  it("상위 10개 밖이라도 이 내전에서 밴·픽된 영웅은 덧붙인다", () => {
    const moonLine = lineOf(prompt, "- 문영채 (영채팀):");
    expect(moonLine).toContain("트레이서 3판 2승 1패");
    expect(moonLine).toContain("첸 1판 1승 0패");
  });

  it("전적 조회에 실패한 선수는 조회 실패, 이전 판이 없는 선수는 기록 없음", () => {
    expect(prompt).toContain("- 이철수 (민행팀): 전적 조회 실패");
    expect(buildDraftFeedbackPrompt(day, game, { ...records, Bar: [] })).toContain("- 이철수 (민행팀): 기록 없음");
  });

  it("그날 앞 판의 밴·픽·승패 요약을 넣는다", () => {
    expect(prompt).toContain("### G1 · 파멸의 탑 · 영채팀 승");
    expect(prompt).toContain("- 민행팀 밴: 첸 / 픽: 알라라크(김민행), 아바투르(이철수)");
    expect(prompt).toContain("- 영채팀 밴: 없음 / 픽: 아나(문영채)");
  });

  it("이 판의 DB 밴 목록도 넣는다", () => {
    expect(prompt).toContain("- 민행팀 밴: 트레이서 / 픽: 제이나(김민행), 아바투르(이철수)");
  });

  it("첫 판이면 앞 판이 없다고 쓰고 뒤 판은 넣지 않는다", () => {
    const first = buildDraftFeedbackPrompt(day, game1, records);
    expect(first).toContain("앞 판 없음");
    expect(first).not.toContain("G2 · 하늘 사원");
  });

  it("저격밴 구분을 요청한다", () => {
    expect(prompt).toContain("저격밴");
  });

  it("가독성 규칙, 중복 밴픽 순서 나열 금지 지침, compare 시각화 블록을 포함한다", () => {
    expect(prompt).toContain("인용구(`>`)");
    expect(prompt).toContain("마크다운 표");
    expect(prompt).toContain("핵심 포인트 3줄");
    expect(prompt).toContain("순서 전체를 줄글로 다시 나열하지 마");
    expect(prompt).toContain("```compare");
  });
});

describe("buildMatchDraftFeedbackPrompt (밴픽, 하루 전체)", () => {
  const prompt = buildMatchDraftFeedbackPrompt(day, records);

  it("판마다 서브에이전트로 밴픽 파일을 달라고 한다", () => {
    expect(prompt).toContain("서브에이전트");
    expect(prompt).toContain("`G1-파멸의탑-밴픽.md`");
    expect(prompt).toContain("`G2-하늘사원-밴픽.md`");
    expect(prompt).not.toContain("`총평.md`");
  });

  it("판별 밴·픽 요약을 모두 넣고, 앞 판만 참고하라고 한다", () => {
    expect(prompt).toContain("### G1 · 파멸의 탑 · 영채팀 승");
    expect(prompt).toContain("### G2 · 하늘 사원 · 민행팀 승");
    expect(prompt).toContain("그 판보다 앞 판");
  });

  it("선수별 영웅 전적은 한 번만 넣는다", () => {
    expect(prompt.split("- 김민행 (민행팀):")).toHaveLength(2);
  });
});
