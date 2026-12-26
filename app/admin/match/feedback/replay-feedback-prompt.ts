import type { HeroWinRateResponse } from "@/app/api/stats/types";
import { HERO_CATALOG } from "@/domain/hots/constants/hero-catalog";
import { MAP_CATALOG } from "@/domain/hots/constants/maps";
import type { MatchHistoryGame, MatchHistoryItem } from "@/domain/hots/types/match-contract";
import { teamNameOf } from "@/domain/hots/utils/team-name";

// AI 피드백 프롬프트의 원본. 리플레이 raw JSON은 `npm run dump:replay`로 뽑아 함께 넘긴다.
const INTRO = `히어로즈 오브 스톰 코치의 시각으로, 아래 평가 지표를 기준으로 이 경기의 피드백을 진행해줘. 결과는 markdown으로 출력해줘.

## 평가 지표
1. 경험치 구조와 특성 구간 선점: 경험치 격차가 라인 경험치로 벌어졌는지 킬 경험치로 잠깐 벌어졌는지, 10·16·20레벨을 먼저 찍은 구간에 실제로 싸움을 걸어 이득을 봤는지
2. 데스의 질: 죽은 횟수보다 언제 어떻게 죽었는지. 오브젝트 직전에 끊겨 4대5로 싸운 데스, 특성이 밀리는데 싸우다 나온 데스, 혼자 끊긴 데스(수적 열세), 한 명씩 차례로 끊기는 줄초상, 16레벨 이후의 데스와 죽어 있던 시간
3. 이득의 건물 전환: 한타나 오브젝트를 이긴 뒤 치유의 샘·요새·성채·우두머리로 이어졌는지 그냥 귀환했는지, 샘과 요새가 어느 쪽에서 먼저 깨졌는지
4. 용병과 오브젝트 타이밍: 오브젝트 직전에 용병을 밀어 넣어 상대에게 라인 수비와 오브젝트 합류 중 하나를 고르게 했는지, 반대로 오브젝트 싸움이나 건물을 밀 타이밍에 엉뚱하게 용병을 돌았는지
5. 역할별 실질 기여: 총딜·총힐보다 역할 수행. 딜러는 전체 딜 중 한타 딜 비중, 탱커는 CC를 건 시간과 받은 피해 대비 데스, 투사는 경험치 기여·용병 처리와 한타 합류의 균형, 힐러는 한타 힐 비중과 한타에서 먼저 죽었는지
6. 특성 적응력: 상대 조합과 경기 흐름에 맞춰 특성을 골랐는지, 매 판 같은 빌드만 찍었는지

## 작성 방향
- 위 지표를 기준으로 리플레이를 읽되, 모든 지표를 기계적으로 나열하지 말고 이 경기의 승패를 실제로 가른 지표 2~3개를 골라 피드백의 중심 근거로 써줘.
- 수치를 잔뜩 나열하지 말고, 지표 기반 피드백과 경기 흐름 및 방향성에 중점해서 작성해줘. 수치는 주장을 뒷받침하는 핵심 근거로만 최소한으로 써줘.
- 쉬운 한국어로 써줘. 영어 용어와 번역투 표현은 피하고, 게임 용어는 한국 히오스 유저들이 실제로 쓰는 말로 써줘.
- 그 전장의 승리 조건(제단, 요새, 공물 등)을 기준으로 흐름을 해석해줘. 킬 수보다 그 킬이 오브젝트와 레벨로 이어졌는지가 중요해.
- 가독성이 중요해. 맨 위 한 줄 총평은 인용구(\`>\`)로 쓰고, 한 불릿은 2문장 이내로 핵심 결론을 \`**볼드**\`로 먼저 적은 뒤 근거를 붙여줘. 팀별 비교나 요약에는 마크다운 표(\`| ... |\`)를 적극 활용해줘.
- 본문에 정확한 초 단위 시각(\`03:46\`, \`17:33\` 등)을 일일이 쓰지 말고, 당시 레벨 구간(예: \`7레벨 구간\`, \`10레벨 직전\`, \`20레벨 한타\`)이나 오브젝트 차수(예: \`2차 신단\`, \`첫 우두머리\`) 중심으로 시점을 표현해줘.

## 구성
1. 경기 요약: 맨 위 인용구(\`>\`)로 한 줄 총평을 쓰고, 승패를 가른 핵심 요인 2~3가지만 짚어줘. (조합과 스탯은 화면에 따로 표시되니 단순 명단 나열은 생략해줘.)
2. 경기 흐름: 경기를 몇 단계로 나누고(초반·10레벨 전후·16~20레벨 등), 단계마다 무슨 일이 있었고 왜 그렇게 됐는지와 승부처. 핵심 변곡점은 아래 \`timeline\` JSON 블록으로 요약해줘.
3. 팀별 피드백: 잘한 점, 고칠 점, 다음 경기 방향성
4. 선수별 피드백: 양 팀 선수 10명 각각의 잘한 점과 고칠 점. 아래 \`players\` JSON 블록으로 정리해줘.

## 시각화 블록 (웹 자동 렌더링)
아래 언어 태그의 펜스 코드블록을 넣으면 웹에서 카드·타임라인으로 자동 렌더링돼. 반드시 유효한 JSON만 쓰고 주석이나 trailing comma는 넣지 마.
- 경기 흐름 요약 (\`\`\`timeline, \`time\`에는 초 단위 시각 대신 \`Lv7\`, \`Lv10\`, \`Lv16\`, \`Lv20\`처럼 당시 레벨을 적어줘):
\`\`\`timeline
[
  { "time": "Lv7", "team": "팀장팀명", "tag": "승부처", "title": "한 줄 제목", "detail": "짧은 설명" }
]
\`\`\`
- 선수별 피드백 (\`\`\`players):
\`\`\`players
[
  { "name": "실명", "hero": "영웅한글명", "team": "팀장팀명", "good": ["잘한 점"], "improve": ["고칠 점"] }
]
\`\`\`

## 데이터 해석 규칙
- 리플레이 내부 시간 순서를 파악할 때만 tracker의 \`GatesOpen\` 이벤트 \`_gameloop\`를 0:00 기준(\`(_gameloop - 그 값) / 16\`초)으로 참고하되, 결과 글에는 초 단위 시각을 나열하지 말고 당시 레벨(예: \`10레벨 vs 9레벨\`, \`16레벨 구간\`)로 시점을 표현해줘.
- 특성과 궁극기의 한글 이름은 확실할 때만 써줘. 확실하지 않으면 영문 ID 대신 효과를 짧게 설명해줘.
- 이동 경로나 스킬 사용 기록은 데이터에 없으니, 사망 위치와 시간으로 추론한 내용은 "(추정)"이라고 표시해줘.
- 데이터에 없는 지표는 평가하지 마: 스킬 적중률, 궁극기를 허공에 썼는지, 한타 중 자리 잡기·카이팅·점사 순서, 이동 동선과 시야 장악.`;

// 밴픽 프롬프트는 경기 프롬프트와 따로 쓴다. 밴픽 순서는 리플레이 tracker에 있다.
const DRAFT_INTRO = `히어로즈 오브 스톰 코치의 시각으로, 아래 밴픽 평가 지표를 기준으로 이 경기의 밴픽(드래프트)만 집중해서 피드백해줘. 경기 운영 피드백은 따로 하니 여기서는 다루지 마. 결과는 markdown으로 출력해줘.

## 밴픽 평가 지표
1. 운영 기반: 라인을 빠르게 정리할 영웅과 용병을 빨리 처리할 영웅이 있는지, 두 라인 경험치를 챙길 수 있는지
2. 전장 승리 조건 궁합: 이 전장이 요구하는 능력을 갖췄는지 (예: 영원의 전쟁터는 불멸자 딜, 파멸의 탑은 제단 싸움과 견제, 저주받은 골짜기는 라인 관리와 합류 속도, 거미 여왕의 무덤은 빠른 라인 정리)
3. 교전 구조: 누가 먼저 싸움을 열 수 있는지(이니시), CC가 이어져 한 명을 확실히 잡을 수 있는지, 상대 진입을 받아치고 아군 딜러를 지킬 수 있는지
4. 강해지는 시점: 초반에 강한 조합인지 후반에 강한 조합인지, 핵심 특성이 열리는 10·16·20레벨에 누가 더 강해지는지
5. 상성과 픽 순서: 먼저 뽑은 영웅이 카운터당하기 쉬웠는지, 여러 역할이 가능한 픽으로 의도를 숨겼는지, 마지막 픽으로 상대 조합의 구멍을 찔렀는지
6. 숙련도와 저격밴: 동호회 내전에서는 손에 익은 영웅이 메타 영웅보다 중요해. 아래 "선수별 영웅 전적"으로 숙련도 낮은 메타 픽을 무리하게 뽑지 않았는지, 상대 핵심 선수의 주력 영웅을 잘 잘랐는지 판단해줘.
7. 실행 난이도: 손발이 정확히 맞아야만 작동하는 조합(콤보 의존, 정교한 진입)인지, 소통이 부족해도 작동하는 단순한 조합인지. 동호회 내전에서는 어려운 조합일수록 감점이야.

## 작성 방향
- 위 지표를 기준으로 판단하되, 모든 지표를 기계적으로 나열하지 말고 이 밴픽의 유불리를 실제로 가른 지표 중심으로 써줘.
- 쉬운 한국어로 써줘. 영어 용어와 번역투 표현은 피하고, 게임 용어는 한국 히오스 유저들이 실제로 쓰는 말로 써줘.
- 결과론으로만 평가하지 마. 밴픽 시점에 알 수 있었던 정보(앞 판 결과, 선수 전적, 이미 나온 밴과 픽)로 그 선택이 합리적이었는지 판단해줘.
- 경기 내용은 조합이 실제로 의도대로 작동했는지 확인하는 근거로만 짧게 써줘. 초 단위 시각은 쓰지 말고 레벨 구간이나 오브젝트 차수로만 짚어줘.
- 가독성이 중요해. 맨 위 한 줄 총평은 인용구(\`>\`)로 쓰고, 한 불릿은 2문장 이내로 핵심 결론을 \`**볼드**\`로 먼저 적은 뒤 근거를 붙여줘. 밴 의도·조합 상성 비교는 줄글 대신 마크다운 표(\`| ... |\`)를 적극 활용해줘.

## 구성
1. 밴픽 요약: 맨 위 인용구(\`>\`)로 한 줄 총평을 쓰고, 이번 밴픽의 핵심 포인트 3줄만 정리해줘. (전체 밴픽 순서는 화면 왼쪽 타임라인에 따로 표시되니 순서 전체를 줄글로 다시 나열하지 마.)
2. 밴 의도: 밴마다 상대 선수의 주력 영웅을 노린 저격밴인지, 메타나 전장 때문인지 구분해줘. 저격밴 판단은 아래 "선수별 영웅 전적"을 근거로 써줘.
3. 픽 흐름: 선픽의 의도, 상대 픽에 대한 대응 픽(카운터), 마지막 픽을 잘 썼는지
4. 조합 평가: 양 팀 조합의 강점과 약점, 서로에 대한 상성, 이 전장의 승리 조건과의 궁합, 조합이 실제 경기에서 의도대로 작동했는지. 항목별 비교는 아래 \`compare\` JSON 블록을 함께 써줘.
5. 앞 판에서의 적응: 앞 판 결과를 보고 바꾼 것과 안 바꾼 것 (첫 판이면 생략)
6. 더 나은 대안: 밴이나 픽을 바꿨다면 어땠을지, 다음에 같은 상황이면 무엇을 고를지

## 시각화 블록 (웹 자동 렌더링)
조합 평가에 \`\`\`compare 펜스 코드블록을 넣으면 웹에서 양 팀 비교 바 차트로 자동 렌더링돼. 반드시 유효한 JSON만 쓰고 주석이나 trailing comma는 넣지 마. (\`team1\`은 명단의 첫 번째 팀, \`team2\`는 두 번째 팀, 1~5점)
- 판끼리 비교할 수 있게 항목은 아래 8개를 이 이름과 순서 그대로 모두 써줘: \`운영\`, \`전장 궁합\`, \`한타력\`, \`초반 주도권\`, \`후반 강함\`, \`상성 우위\`, \`숙련도\`, \`쉬운 운용\`.
- \`쉬운 운용\`은 손발이 덜 맞아도 작동하는 조합일수록 높은 점수야. 점수 차가 나는 항목에는 \`note\`로 이유를 짧게 적어줘.
\`\`\`compare
{
  "metrics": [
    { "label": "운영", "team1": 2, "team2": 5, "note": "상대만 라인 정리 영웅 보유" },
    { "label": "한타력", "team1": 4, "team2": 3, "note": "광역 CC 우위" }
  ]
}
\`\`\`

## 밴픽 순서 읽는 법
- tracker의 \`NNet.Replay.Tracker.SHeroBannedEvent\`와 \`NNet.Replay.Tracker.SHeroPickedEvent\`가 실제 진행 순서대로 들어 있어. 두 이벤트를 배열에 나온 순서 그대로 이어 읽으면 밴픽 순서야. \`_gameloop\`로는 순서를 판단하지 마.
- \`m_controllingPlayer\`는 \`details.m_playerList\`의 순번(0부터)이야. 그 선수의 \`m_name\`(게임 닉네임)으로 아래 명단의 실명과 맞춰줘.
- \`m_controllingTeam\`은 \`m_teamId + 1\`이야. 그 팀 선수들의 닉네임으로 어느 팀(팀장 이름)인지 맞춰줘.
- \`m_hero\`는 내부 ID라 영웅 이름과 다를 수 있어(예: \`Crusader\`=요한나, \`DemonHunter\`=발라, \`L90ETC\`=정예 타우렌 족장). 픽은 선수의 영웅으로, 밴은 아래 DB 밴 목록으로 맞춰줘.`;

const SUMMARY_GUIDE = `## 총평 (\`총평.md\`)
모든 판의 분석이 끝난 뒤, 판별 결과를 모아서 이 내전 하루 전체의 총평을 써줘. 맨 위 인용구(\`>\`)로 오늘 내전 한 줄 총평을 쓰고, 불릿은 2문장 이내·볼드 선두로, 팀 비교는 마크다운 표를 활용해줘. 초 단위 시각은 쓰지 말고 레벨 구간이나 경기 흐름 중심으로 표현해줘.
1. 오늘의 흐름: 판마다 한두 줄로 무슨 일이 있었고 스코어가 어떻게 흘러갔는지
2. 팀별 공통 패턴: 여러 판에 걸쳐 반복된 강점과 약점
3. 오늘 눈에 띈 선수: 양 팀에서 활약이 좋았던 선수와 이유
4. 다음 내전 과제: 팀별로 다음에 바로 고칠 것 2~3개`;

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
  const names = match.teams
    .toSorted((a, b) => a.teamNumber - b.teamNumber)
    .map((t) => teamNameFor(match, t.teamNumber));
  return `- 팀은 팀장 이름으로 불러줘: ${names.join(", ")}. "1팀/2팀"이나 블루/레드로 부르지 마.
- 리플레이의 \`m_teamId\` 순서는 아래와 다를 수 있으니, \`details.m_playerList\`의 \`m_name\`(게임 닉네임)이나 \`m_hero\`(영웅)로 선수와 팀을 맞춰줘.
- 선수는 "실명 (영웅)"으로 쓰고, 게임 닉네임은 쓰지 마.`;
}

/** playerId → 그 내전 이전의 영웅별 전적. 조회 실패한 선수는 키가 없다("전적 조회 실패"로 표기). */
export type PlayerHeroRecords = Readonly<Record<string, ReadonlyArray<HeroWinRateResponse>>>;

const TOP_HERO_COUNT = 10;

function formatHeroRecord(stat: HeroWinRateResponse): string {
  return `${HERO_CATALOG[stat.hero]?.nameKo ?? stat.hero} ${stat.totalGames}판 ${stat.wins}승 ${stat.losses}패`;
}

/** 선수마다 판수 상위 영웅과, 순위 밖이어도 이 내전에서 밴·픽된 영웅의 이전 전적. */
function heroRecordSection(match: MatchHistoryItem, records: PlayerHeroRecords): string {
  const heroesInMatch = new Set(
    match.games.flatMap((g) => g.teams.flatMap((t) => [...t.members.map((m) => m.hero), ...t.bans.map((b) => b.hero)])),
  );

  const lines = match.teams
    .toSorted((a, b) => a.teamNumber - b.teamNumber)
    .flatMap((team) =>
      team.members.map((member) => {
        const label = `- ${member.name} (${teamNameFor(match, team.teamNumber)}):`;
        if (!(member.id in records)) {
          return `${label} 전적 조회 실패`;
        }
        const stats = records[member.id]
          .filter((s) => s.totalGames > 0)
          .toSorted((a, b) => b.totalGames - a.totalGames);
        if (stats.length === 0) {
          return `${label} 기록 없음`;
        }
        const top = stats.slice(0, TOP_HERO_COUNT);
        const extra = stats.slice(TOP_HERO_COUNT).filter((s) => heroesInMatch.has(s.hero));
        return `${label} ${[...top, ...extra].map(formatHeroRecord).join(", ")}`;
      }),
    );

  return `## 선수별 영웅 전적 (이 내전 이전, 저격밴 판단용)
판수가 많은 순으로 상위 ${TOP_HERO_COUNT}개이고, 그 밖이라도 이 내전에서 밴되거나 픽된 영웅은 덧붙였어.
${lines.join("\n")}`;
}

function gameFileBase(game: MatchHistoryGame): string {
  return `G${game.gameNumber}-${MAP_CATALOG[game.map].nameKo.replace(/\s/g, "")}`;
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

function heroNameOf(hero: string): string {
  return HERO_CATALOG[hero as keyof typeof HERO_CATALOG]?.nameKo ?? hero;
}

/** 한 판의 팀별 밴·픽과 승패 (DB 기록). */
function draftSummary(match: MatchHistoryItem, game: MatchHistoryGame): string {
  const teams = game.teams.toSorted((a, b) => a.teamNumber - b.teamNumber);
  const winner = teams.find((t) => t.result === "WIN");
  const outcome = winner ? `${teamNameFor(match, winner.teamNumber)} 승` : "무승부";
  const lines = teams.map((team) => {
    const bans = team.bans.toSorted((a, b) => a.banOrder - b.banOrder).map((b) => heroNameOf(b.hero));
    const picks = team.members.map((m) => `${heroNameOf(m.hero)}(${m.player.name})`);
    return `- ${teamNameFor(match, team.teamNumber)} 밴: ${bans.join(", ") || "없음"} / 픽: ${picks.join(", ")}`;
  });
  return [`### ${gameLabel(game)} · ${outcome}`, ...lines].join("\n");
}

function previousDrafts(match: MatchHistoryItem, game: MatchHistoryGame): string {
  const previous = match.games
    .filter((g) => g.gameNumber < game.gameNumber)
    .toSorted((a, b) => a.gameNumber - b.gameNumber);
  return previous.length > 0 ? previous.map((g) => draftSummary(match, g)).join("\n\n") : "앞 판 없음 (이 판이 첫 판)";
}

/** 선택한 판의 경기 피드백 프롬프트. 팀(팀장 이름)·선수(실명) 명단을 넣는다. */
export function buildReplayFeedbackPrompt(match: MatchHistoryItem, game: MatchHistoryGame): string {
  return `${INTRO}

## 결과 파일
- \`${gameFileBase(game)}.md\`: 위 구성(경기 요약~선수별 피드백)

## 이 경기의 팀과 선수 (${gameLabel(game)})
${namingRules(match)}

${rosterTables(match, game)}

아래는 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}

/** 하루 내전의 모든 판을 판별 서브에이전트로 나눠 경기 피드백을 쓰고, 끝으로 총평을 쓰게 하는 프롬프트. */
export function buildMatchFeedbackPrompt(match: MatchHistoryItem): string {
  const games = match.games.toSorted((a, b) => a.gameNumber - b.gameNumber);
  const fileNames = games.map((g) => `\`${gameFileBase(g)}.md\``);
  const sections = games.map((g) => `## ${gameLabel(g)}\n\n${rosterTables(match, g)}`);

  return `${INTRO}

${SUMMARY_GUIDE}

## 진행 방식
- 첨부한 raw JSON 파일 ${games.length}개는 이 내전의 ${games.map((g) => `G${g.gameNumber}`).join(", ")}이야. 파일 순서나 이름은 판 순서와 다를 수 있으니, 각 파일의 전장과 \`details.m_playerList\`의 닉네임·영웅으로 아래 판별 명단과 맞춰줘.
- 판마다 서브에이전트를 하나씩 띄워 병렬로 분석해줘. 각 서브에이전트에는 위의 작성 방향·구성·데이터 해석 규칙, 아래 팀 규칙, 그 판의 명단과 그 판의 JSON 파일만 넘겨줘. 다른 판의 내용을 섞지 마.
- 결과는 판마다 별도의 md 파일로 줘: ${fileNames.join(", ")}. 각 파일은 위 구성(경기 요약~선수별 피드백)을 그대로 따라줘.
- 판별 분석이 모두 끝나면 결과를 모아서 \`총평.md\`를 써줘.

## 팀 규칙
${namingRules(match)}

${sections.join("\n\n")}

첨부한 파일은 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}

/** 선택한 판의 밴픽 피드백 프롬프트. 명단, 이 판과 앞 판들의 밴·픽, 선수별 영웅 전적을 넣는다. */
export function buildDraftFeedbackPrompt(
  match: MatchHistoryItem,
  game: MatchHistoryGame,
  records: PlayerHeroRecords,
): string {
  return `${DRAFT_INTRO}

## 결과 파일
- \`${gameFileBase(game)}-밴픽.md\`: 위 구성(밴픽 요약~더 나은 대안)

## 이 경기의 팀과 선수 (${gameLabel(game)})
${namingRules(match)}

${rosterTables(match, game)}

## 이 판의 밴·픽 (DB 기록)
${draftSummary(match, game)}

## 그날 앞 판들의 밴·픽·승패 (DB 기록)
${previousDrafts(match, game)}

${heroRecordSection(match, records)}

아래는 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}

/** 하루 내전의 모든 판을 판별 서브에이전트로 나눠 밴픽 피드백을 쓰게 하는 프롬프트. */
export function buildMatchDraftFeedbackPrompt(match: MatchHistoryItem, records: PlayerHeroRecords): string {
  const games = match.games.toSorted((a, b) => a.gameNumber - b.gameNumber);
  const fileNames = games.map((g) => `\`${gameFileBase(g)}-밴픽.md\``);
  const sections = games.map((g) => `## ${gameLabel(g)}\n\n${rosterTables(match, g)}`);

  return `${DRAFT_INTRO}

## 진행 방식
- 첨부한 raw JSON 파일 ${games.length}개는 이 내전의 ${games.map((g) => `G${g.gameNumber}`).join(", ")}이야. 파일 순서나 이름은 판 순서와 다를 수 있으니, 각 파일의 전장과 \`details.m_playerList\`의 닉네임·영웅으로 아래 판별 명단과 맞춰줘.
- 판마다 서브에이전트를 하나씩 띄워 병렬로 분석해줘. 각 서브에이전트에는 위의 작성 방향·구성·밴픽 순서 읽는 법, 아래 팀 규칙과 선수별 영웅 전적, 그 판의 명단, 아래 "판별 밴·픽·승패" 중 그 판과 그 판보다 앞 판의 요약, 그 판의 JSON 파일만 넘겨줘. 뒤 판의 결과는 넘기지 마(밴픽 시점에는 몰랐던 정보야).
- 결과는 판마다 별도의 md 파일로 줘: ${fileNames.join(", ")}. 각 파일은 위 구성(밴픽 요약~더 나은 대안)을 그대로 따라줘.

## 팀 규칙
${namingRules(match)}

${heroRecordSection(match, records)}

## 판별 밴·픽·승패 (DB 기록)
${games.map((g) => draftSummary(match, g)).join("\n\n")}

${sections.join("\n\n")}

첨부한 파일은 .StormReplay를 디코딩한 raw JSON이야 ${RAW_JSON_NOTE}.
`;
}
