import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { teamNameOf } from "@/domain/hots/utils/team-name";

// AI 피드백 프롬프트의 원본. 리플레이 raw JSON은 `npm run dump:replay`로 뽑아 함께 넘긴다.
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

const RAW_JSON_NOTE = "(header, details, attributes, tracker events. 미니언과 소환물 이벤트는 제거함)";

const RESULT_LABEL: Record<string, string> = { WIN: "승", LOSE: "패", DRAW: "무승부" };

type Leader = MatchHistoryItem["teams"][number]["leader"];

function leaderOf(match: MatchHistoryItem, teamNumber: number): Leader | undefined {
  return match.teams.find((t) => t.teamNumber === teamNumber)?.leader;
}

function teamNameFor(match: MatchHistoryItem, teamNumber: number): string {
  const leader = leaderOf(match, teamNumber);
  return leader ? teamNameOf(leader.name) : `${teamNumber}팀`;
}

function namingRules(match: MatchHistoryItem): string {
  const names = match.teams.toSorted((a, b) => a.teamNumber - b.teamNumber).map((t) => teamNameFor(match, t.teamNumber));
  return `- 팀은 팀장 이름으로 불러줘: ${names.join(", ")}. "1팀/2팀"이나 블루/레드로 부르지 마.
- 리플레이의 \`m_teamId\` 순서는 아래와 다를 수 있으니, \`details.m_playerList\`의 \`m_name\`(게임 닉네임)이나 \`m_hero\`(영웅)로 선수와 팀을 맞춰줘.
- 선수는 "실명 (영웅)"으로 쓰고, 게임 닉네임은 쓰지 마.`;
}

function gameLabel(game: MatchHistoryGame): string {
  return `G${game.gameNumber} · ${MAP_CATALOG[game.map].nameKo}`;
}

function rosterTables(match: MatchHistoryItem, game: MatchHistoryGame): string {
  return game.teams
    .toSorted((a, b) => a.teamNumber - b.teamNumber)
    .map((team) => {
      const leader = leaderOf(match, team.teamNumber);
      const rows = team.members.map(
        (m) => `| ${m.player.name} | ${m.player.nickname} | ${HERO_CATALOG[m.hero].nameKo} (${m.hero}) |`,
      );
      return [
        `### ${teamNameFor(match, team.teamNumber)}${leader ? ` (팀장 ${leader.name})` : ""} · ${RESULT_LABEL[team.result] ?? team.result}`,
        "| 실명 | 게임 닉네임 | 영웅 |",
        "|---|---|---|",
        ...rows,
      ].join("\n");
    })
    .join("\n\n");
}

/** 선택한 판의 팀(팀장 이름)·선수(실명) 명단을 넣은 AI 피드백 프롬프트를 만든다. */
export function buildReplayFeedbackPrompt(match: MatchHistoryItem, game: MatchHistoryGame): string {
  return `${INTRO}

## 이 경기의 팀과 선수 (${gameLabel(game)})
${namingRules(match)}

${rosterTables(match, game)}

아래는 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}

/** 하루 내전의 모든 판을 한 대화에서 판별 서브에이전트로 나눠 분석하게 하는 프롬프트를 만든다. */
export function buildMatchFeedbackPrompt(match: MatchHistoryItem): string {
  const games = match.games.toSorted((a, b) => a.gameNumber - b.gameNumber);
  const fileNames = games.map((g) => `\`G${g.gameNumber}-${MAP_CATALOG[g.map].nameKo.replace(/\s/g, "")}.md\``);
  const sections = games.map((g) => `## ${gameLabel(g)}\n\n${rosterTables(match, g)}`);

  return `${INTRO}

## 진행 방식
- 첨부한 raw JSON 파일 ${games.length}개는 이 내전의 ${games.map((g) => `G${g.gameNumber}`).join(", ")}이야. 파일 순서나 이름은 판 순서와 다를 수 있으니, 각 파일의 전장과 \`details.m_playerList\`의 닉네임·영웅으로 아래 판별 명단과 맞춰줘.
- 판마다 서브에이전트를 하나씩 띄워 병렬로 분석해줘. 각 서브에이전트에는 위의 작성 방향·구성·데이터 해석 규칙, 아래 팀 규칙, 그 판의 명단과 그 판의 JSON 파일만 넘겨줘. 다른 판의 내용을 섞지 마.
- 결과는 판마다 별도의 md 파일로 줘: ${fileNames.join(", ")}. 각 파일은 위 구성(경기 요약~선수별 피드백)을 그대로 따라줘.

## 팀 규칙
${namingRules(match)}

${sections.join("\n\n")}

첨부한 파일은 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}
