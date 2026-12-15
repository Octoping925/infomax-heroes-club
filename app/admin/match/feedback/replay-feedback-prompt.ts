import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { teamNameOf } from "@/domain/hots/utils/team-name";

// AI 피드백 프롬프트의 원본. 리플레이 raw JSON은 `npm run dump:replay`로 뽑아 이 프롬프트 뒤에 붙인다.
const INTRO = `히어로즈 오브 스톰의 세계적인 코치가 사용하는 지표들을 이용해서, 이 경기의 피드백을 진행해줘. 결과는 markdown으로 출력해줘.

## 작성 방향
- 수치를 잔뜩 나열하지 말고, 지표 기반 피드백과 경기 흐름 및 방향성에 중점해서 작성해줘. 수치는 주장을 뒷받침하는 핵심 근거로만 최소한으로 써줘.
- 쉬운 한국어로 써줘. 영어 용어와 번역투 표현은 피하고, 게임 용어는 한국 히오스 유저들이 실제로 쓰는 말로 써줘.
- 그 전장의 승리 조건(제단, 요새, 공물 등)을 기준으로 흐름을 해석해줘. 킬 수보다 그 킬이 오브젝트와 레벨로 이어졌는지가 중요해.

## 구성
1. 경기 요약: 전장, 경기 시간, 승패, 양 팀 조합(실명(영웅)), 한 줄 총평
2. 경기 흐름: 경기를 몇 단계로 나누고, 단계마다 무슨 일이 있었고 왜 그렇게 됐는지와 승부처
3. 팀별 피드백: 잘한 점, 고칠 점, 다음 경기 방향성
4. 선수별 피드백: 양 팀 선수 10명 각각의 잘한 점과 고칠 점. 선수는 "실명 (영웅)"으로 표기

## 데이터 해석 규칙
- 시간은 tracker의 \`GatesOpen\` 이벤트 \`_gameloop\`를 0:00으로 잡고, \`(_gameloop - 그 값) / 16\`초로 계산해줘. 리플레이 시작 시점을 0:00으로 쓰지 마.
- 특성과 궁극기의 한글 이름은 확실할 때만 써줘. 확실하지 않으면 영문 ID 대신 효과를 짧게 설명해줘.
- 이동 경로나 스킬 사용 기록은 데이터에 없으니, 사망 위치와 시간으로 추론한 내용은 "(추정)"이라고 표시해줘.`;

const OUTRO =
  "아래는 .StormReplay를 디코딩한 raw JSON이야 (header, details, attributes, tracker events. 미니언과 소환물 이벤트는 제거함).";

const RESULT_LABEL: Record<string, string> = { WIN: "승", LOSE: "패", DRAW: "무승부" };

/** 선택한 판의 팀(팀장 이름)·선수(실명) 명단을 넣은 AI 피드백 프롬프트를 만든다. */
export function buildReplayFeedbackPrompt(match: MatchHistoryItem, game: MatchHistoryGame): string {
  const teams = game.teams.toSorted((a, b) => a.teamNumber - b.teamNumber);
  const teamNames = teams.map((team) => {
    const leader = match.teams.find((t) => t.teamNumber === team.teamNumber)?.leader;
    return { leader, name: leader ? teamNameOf(leader.name) : `${team.teamNumber}팀` };
  });

  const rosters = teams.map((team, index) => {
    const { leader, name } = teamNames[index];
    const rows = team.members.map(
      (m) => `| ${m.player.name} | ${m.player.nickname} | ${HERO_CATALOG[m.hero].nameKo} (${m.hero}) |`,
    );
    return [
      `### ${name}${leader ? ` (팀장 ${leader.name})` : ""} · ${RESULT_LABEL[team.result] ?? team.result}`,
      "| 실명 | 게임 닉네임 | 영웅 |",
      "|---|---|---|",
      ...rows,
    ].join("\n");
  });

  const roster = `## 이 경기의 팀과 선수 (G${game.gameNumber} · ${MAP_CATALOG[game.map].nameKo})
- 팀은 팀장 이름으로 불러줘: ${teamNames.map((t) => t.name).join(", ")}. "1팀/2팀"이나 블루/레드로 부르지 마.
- 리플레이의 \`m_teamId\` 순서는 아래와 다를 수 있으니, \`details.m_playerList\`의 \`m_name\`(게임 닉네임)이나 \`m_hero\`(영웅)로 선수와 팀을 맞춰줘.
- 선수는 "실명 (영웅)"으로 쓰고, 게임 닉네임은 쓰지 마.

${rosters.join("\n\n")}`;

  return `${INTRO}\n\n${roster}\n\n${OUTRO}\n`;
}
