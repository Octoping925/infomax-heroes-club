# 내전 피드백 페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 판별 피드백을 전용 페이지로 옮기고, 판별 밴픽 피드백·내전 총평·선수별 영웅 전적을 넣은 AI 프롬프트를 추가한다.

**Architecture:** `Game.draftFeedback`·`Match.summary` 칼럼을 추가하고, 기존 `/api/matches/[matchId]/feedback`을 세 종류(`summary`/`game`/`draft`)로 넓힌다. 조회 로직은 `getMatchFeedback`으로 도메인에 두고 API와 새 서버 페이지가 함께 쓴다. 프롬프트 빌더는 순수 함수로 두고, 선수 영웅 전적은 관리자 페이지가 기존 stats API(`before` 추가)로 불러와 인자로 넘긴다.

**Tech Stack:** Next.js 16.4 App Router, Prisma, vitest, react-markdown(`FeedbackMarkdown`)

**Spec:** `docs/superpowers/specs/2026-12-16-feedback-page-design.md`

## Global Constraints

- 피드백 본문 최대 50,000자(`MAX_FEEDBACK_LENGTH`), 공백뿐이면 null로 저장하고, 저장할 때 trim하지 않는다.
- PUT은 관리자 전용이다(proxy가 비-GET을 인증). GET은 공개다.
- 점심 내전(`MatchType.LUNCH`)은 건드리지 않는다.
- 2칸 들여쓰기, 큰따옴표, 트레일링 콤마, `any`는 금지. 매 태스크가 끝나면 `npm run lint`, `npx tsc --noEmit`, `npm test`를 실행한다.
- Next 코드를 쓰기 전에 `node_modules/next/dist/docs/01-app/01-getting-started/03-layouts-and-pages.md`(동적 세그먼트 `params: Promise<...>`)를 확인한다.

## Review Focus

- 관리자 입력기에서 종류(경기/밴픽/총평)를 바꿀 때 저장하지 않은 변경이 있으면 기존 판 전환과 똑같이 confirm한다. 바꾸면 draft가 그 종류에 저장된 본문으로 바뀌어야 한다. → Task 5 수동 확인
- 피드백이 하나도 없는 내전의 피드백 페이지는 404가 아니라 "아직 피드백이 없어요"를 보여준다. 내전 자체가 없으면 `notFound()`. → Task 6
- PUT `target: "summary"`는 gameId 없이 동작하고, 다른 내전의 gameId로 `game`/`draft`를 보내면 404. → Task 2 테스트
- `before`는 그 시각 **미만**만 센다(같은 내전 제외). 잘못된 날짜 문자열은 무시한다. → Task 3 테스트
- 선수 전적 조회가 일부 실패해도 프롬프트는 만들어지고, 그 선수 줄은 "기록 없음"으로 나온다. → Task 4 테스트, Task 5

---

### Task 1: DB 칼럼 추가

**Files:**
- Modify: `prisma/schema.prisma` (`Match`에 `summary String? // 내전 총평 마크다운`, `Game`의 `feedback` 아래에 `draftFeedback String? // 판별 밴픽 피드백 마크다운`)
- Create: `prisma/migrations/20261216120000_add_draft_feedback_and_summary/migration.sql`
- Modify: `generated/prisma/**` (생성물)

- [ ] **Step 1:** 스키마를 수정하고, 기존 `20261215120000_add_game_feedback`과 같은 형식으로 SQL을 쓴다: `ALTER TABLE "games" ADD COLUMN "draftFeedback" TEXT;`와 `ALTER TABLE "matches" ADD COLUMN "summary" TEXT;`
- [ ] **Step 2:** `npx prisma generate`를 실행한다. 생성물에 `draftFeedback`·`summary`가 나오면 성공이다. 로컬 DB가 있으면 `npx prisma migrate dev`를 실행한다.
- [ ] **Step 3:** 커밋한다. `feat(db): 밴픽 피드백·내전 총평 칼럼 추가`

### Task 2: 피드백 조회 도메인과 API 확장

**Files:**
- Modify: `domain/hots/types/match-contract.ts`
- Create: `domain/hots/service/match/feedback.ts`, `domain/hots/service/match/feedback.spec.ts`
- Modify: `domain/hots/service/match-service.ts` (`export * from "./match/feedback";`)
- Modify: `app/api/matches/[matchId]/feedback/route.ts`, `route.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  // match-contract.ts
  export type GameFeedback = { readonly feedback?: string; readonly draftFeedback?: string };
  export type MatchFeedback = { readonly summary: string | null; readonly games: Readonly<Record<string, GameFeedback>> };
  export type FeedbackTarget = "summary" | "game" | "draft";
  // feedback.ts
  export async function getMatchFeedback(matchId: string): Promise<MatchFeedback | null> // 내전이 없으면 null
  ```
  - GET 응답: `MatchFeedback`(내전이 없으면 404)
  - PUT 요청: `{ target: FeedbackTarget, gameId?: string, text: string | null }`
  - PUT 응답: `{ success: true, target: FeedbackTarget, gameId: string | null, text: string | null }`

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`feedback.spec.ts`, 기존 route.spec처럼 `@/config/prisma`를 vi.mock한다)
  - `getMatchFeedback은 null이 아닌 칸만 games에 담는다`: `prisma.match.findUnique`가 `{ summary: "총평", games: [{ id: "g1", feedback: "a", draftFeedback: null }, { id: "g2", feedback: null, draftFeedback: null }] }`을 반환하면 → `{ summary: "총평", games: { g1: { feedback: "a" } } }`
  - `내전이 없으면 null`
- [ ] **Step 2:** `npx vitest run domain/hots/service/match/feedback.spec.ts`를 실행한다. 모듈이 없어서 FAIL이 나와야 한다.
- [ ] **Step 3:** `getMatchFeedback`을 구현한다. `prisma.match.findUnique({ where: { id }, select: { summary: true, games: { select: { id, feedback, draftFeedback } } } })` 한 번만 조회한다.
- [ ] **Step 4: route.spec.ts를 새 형식으로 바꾼다** (mock에 `match.findUnique`, `match.update`를 추가한다)
  - `GET은 getMatchFeedback 결과를 그대로 반환` / `GET은 내전이 없으면 404`
  - `PUT summary는 gameId 없이 match.summary를 갱신`: `{ target: "summary", text: "# 총평" }` → `match.update({ where: { id: "m1" }, data: { summary: "# 총평" } })`, 응답 `gameId: null`
  - `PUT draft는 game.draftFeedback을 갱신`: `{ target: "draft", gameId: "g1", text: "밴픽" }` → `game.update({ where: { id: "g1" }, data: { draftFeedback: "밴픽" } })`
  - `PUT target이 셋 중 하나가 아니면 400`
  - `PUT game/draft에서 gameId가 없으면 400`, `다른 내전 판이면 404`(기존 테스트를 유지하고 target을 추가한다)
  - `PUT summary에서 내전이 없으면 404`
  - 기존 50,000자 초과 400, 공백 → null 테스트는 `text` 필드로 유지한다.
- [ ] **Step 5:** route를 구현한다. GET은 `getMatchFeedback`에 위임한다. PUT은 target으로 갱신할 칼럼을 고른다(`game`→`feedback`, `draft`→`draftFeedback`, `summary`→`Match.summary`). 검증 순서와 에러 문구는 기존 것을 따른다.
- [ ] **Step 6:** `npx vitest run domain/hots/service/match app/api/matches` 실행 결과 PASS.
- [ ] **Step 7:** 커밋한다. `feat(api): 피드백 API에 밴픽·총평 추가`

> 이 태스크가 끝나면 `MatchCard`와 관리자 입력기가 옛 응답 형식(`feedbacks`)을 쓰고 있어 깨진다. Task 5와 6에서 고친다. `npx tsc --noEmit` 오류는 그 두 파일에서만 나와야 한다.

### Task 3: 선수 영웅 전적 API에 `before` 추가

**Files:**
- Modify: `app/api/stats/utils/query.ts`, `app/api/stats/utils/query.spec.ts`
- Modify: `app/api/stats/players/[nickname]/heroes/route.ts`

**Interfaces:**
- Produces: `export function buildPlayedAtFilter(year: number | undefined, before: string | null | undefined): { readonly gte?: Date; readonly lt?: Date } | undefined`
- `GET /api/stats/players/[nickname]/heroes?before=<ISO>` → 응답 형식은 기존 `PlayerHeroWinRateResponse` 그대로

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`query.spec.ts`)
  - `before만 있으면 lt만 건다`: `buildPlayedAtFilter(undefined, "2026-12-16T00:00:00.000Z")` → `{ lt: new Date("2026-12-16T00:00:00.000Z") }`
  - `year와 before가 함께면 더 이른 lt를 쓴다`: `buildPlayedAtFilter(2026, "2026-06-01T00:00:00.000Z")` → `gte`는 연도 시작, `lt`는 before
  - `잘못된 before는 무시한다`: `buildPlayedAtFilter(undefined, "abc")` → `undefined`
  - `둘 다 없으면 undefined`
- [ ] **Step 2:** `npx vitest run app/api/stats/utils/query.spec.ts` → FAIL
- [ ] **Step 3:** `buildPlayedAtFilter`를 구현한다. 내부에서 `buildPlayedAtYearFilter`를 재사용한다. route에서는 `buildPlayedAtYearFilter(year)` 대신 `buildPlayedAtFilter(year, searchParams.get("before"))`를 쓴다.
- [ ] **Step 4:** 테스트가 PASS하는지 확인하고 커밋한다. `feat(stats): 선수 영웅 전적에 before 기준일 필터`

### Task 4: AI 프롬프트에 밴픽·총평·선수 영웅 전적 추가

**Files:**
- Modify: `app/admin/match/feedback/replay-feedback-prompt.ts`, `replay-feedback-prompt.spec.ts`

**Interfaces:**
- Consumes: `HeroWinRateResponse` (`@/app/api/stats/types`)
- Produces:
  ```ts
  /** playerId → 그 내전 이전의 영웅별 전적. 조회 실패한 선수는 키가 없다. */
  export type PlayerHeroRecords = Readonly<Record<string, ReadonlyArray<HeroWinRateResponse>>>;
  export function buildReplayFeedbackPrompt(match: MatchHistoryItem, game: MatchHistoryGame, records: PlayerHeroRecords): string
  export function buildMatchFeedbackPrompt(match: MatchHistoryItem, records: PlayerHeroRecords): string
  ```

- [ ] **Step 1: 실패하는 테스트를 쓴다** (기존 spec의 fixture를 쓰고 game에 `bans`를 추가한다. 예: 1팀이 `Ana`를 밴)
  - `선수별 영웅 전적을 판수 순 상위 10개로 넣는다`: 김민행(`Foo`)에게 영웅 12개를 주면 판수 상위 10개만 나오고, 줄 형식은 `- 김민행 (민행팀): 제이나 23판 15승 8패, ...`이다.
  - `상위 10개 밖이라도 이 내전에서 밴·픽된 영웅은 덧붙인다`: 문영채가 11번째로 많이 한 `Ana`가 밴됐으면 문영채 줄에 `아나`가 들어간다.
  - `전적이 없는 선수는 "기록 없음"`: records에 `Bar` 키가 없으면 → `- 이철수 (민행팀): 기록 없음`
  - `밴픽 작성 방향에 저격밴 구분을 요청한다`: 프롬프트에 `저격밴`이 들어간다.
  - `판 하나 프롬프트는 밴픽 파일도 요구한다`: `G2-하늘사원-밴픽.md`가 들어간다(전장 이름은 `MAP_CATALOG`에서 공백을 뺀 값).
  - `하루 전체 프롬프트는 판별 밴픽 파일과 총평.md를 요구한다`: 판마다 `-밴픽.md`가 있고 `총평.md`가 들어간다.
  - 기존 테스트는 세 번째 인자 `{}`로 고친다.
- [ ] **Step 2:** `npx vitest run app/admin/match/feedback` → FAIL
- [ ] **Step 3:** 구현한다.
  - `heroRecordSection(match, records)`: 섹션 제목은 `## 선수별 영웅 전적 (이 내전 이전, 저격밴 판단용)`이다. 선수는 `match.teams`의 members 순서로 나열하고, 팀명은 `teamNameFor`를 쓴다. 덧붙이는 영웅은 그 내전 모든 판의 밴·픽 영웅 중 그 선수 기록에 있는 것이다. 판수 0인 영웅은 쓰지 않는다.
  - `DRAFT_GUIDE` 상수를 둔다. 밴픽 구성은 양 팀 밴 의도(저격밴인지 메타·전장 때문인지 구분), 픽 조합과 상성, 전장 궁합, 더 나은 대안 순서다. 선수 전적은 저격밴 판단의 근거로만 쓰고, 픽 순서가 데이터에 없으면 추정하지 말라고 적는다.
  - `SUMMARY_GUIDE` 상수를 둔다. 총평은 하루 전체 프롬프트에만 넣고, 판별 결과를 모은 뒤에 쓴다. 구성은 오늘의 흐름, 팀별 공통 패턴(밴픽 포함), MVP급 활약, 다음 내전 과제다.
  - 두 빌더 모두 팀 규칙 아래에 `heroRecordSection`을 넣는다.
- [ ] **Step 4:** PASS를 확인하고 커밋한다. `feat(admin): 피드백 프롬프트에 밴픽·총평·선수 영웅 전적 추가`

### Task 5: 관리자 입력기에 종류 선택과 전적 조회 추가

**Files:**
- Modify: `app/admin/match/feedback/page.tsx`

**Interfaces:**
- Consumes: Task 2의 `MatchFeedback`, `FeedbackTarget`, PUT 형식. Task 3의 `?before=`. Task 4의 빌더 시그니처와 `PlayerHeroRecords`

- [ ] **Step 1:** 상태를 바꾼다. `feedbacks: Record<string,string>` 대신 `feedback: MatchFeedback | null`, 그리고 `target: FeedbackTarget`(기본값 `"game"`)을 둔다. 저장된 본문은 `target === "summary" ? feedback.summary : feedback.games[selectedGameId]?.[target === "game" ? "feedback" : "draftFeedback"]`에서 가져온다(`?? ""`).
- [ ] **Step 2:** 판 선택 옆에 종류 라디오(경기 / 밴픽 / 총평)를 둔다. 스타일은 기존 `promptScope` 라디오를 재사용한다. 총평을 고르면 판 선택을 비활성화한다. 종류를 바꿀 때는 `confirmDiscard()`를 거치고, draft를 저장된 본문으로 바꾼다. 저장 성공 후에는 `feedback`을 응답의 `target`/`gameId`/`text`로 갱신한다. 판 탭의 📝 표시는 그 판에 `feedback`이나 `draftFeedback`이 있으면 붙인다.
- [ ] **Step 3:** 전적을 조회한다. 내전이 바뀌면 그 내전 `teams[].members`의 선수별로 `/api/stats/players/${encodeURIComponent(nickname)}/heroes?before=${encodeURIComponent(match.playedAt)}`를 병렬(`Promise.allSettled`)로 부른다. 성공한 것만 `records[playerId] = heroStats`에 넣는다. 조회 중에는 "프롬프트 복사" 버튼을 비활성화하고 "선수 전적 불러오는 중…"을 표시한다. 내전이 바뀌면 이전 응답을 버린다(기존 `cancelled` 패턴).
- [ ] **Step 4:** `npm run lint && npx tsc --noEmit`를 실행한다. 이 파일에서 오류가 없어야 한다.
- [ ] **Step 5: 수동 확인**(`npm run dev`, `/admin/match/feedback`)
  - 판 G1에서 밴픽 종류를 골라 저장 → 경기로 전환 → 다시 밴픽으로 돌아왔을 때 본문이 남아 있다.
  - 수정 중에 종류를 바꾸면 confirm이 뜬다.
  - 총평을 저장 → 새로고침 후 다시 불러와진다.
  - 프롬프트에 선수 10명의 전적 섹션이 있고, 그 내전 당일 판이 판수에 포함되지 않는다(stats 페이지 숫자보다 작거나 같다).
- [ ] **Step 6:** 커밋한다. `feat(admin): 피드백 입력기에 밴픽·총평 종류와 선수 전적 추가`

### Task 6: 피드백 페이지와 전적 카드 링크

**Files:**
- Create: `app/match-history/[matchId]/feedback/page.tsx`(서버), `app/match-history/[matchId]/feedback/FeedbackView.tsx`(클라이언트, 판 탭 상태)
- Modify: `app/match-history/components/MatchCard.tsx`

**Interfaces:**
- Consumes: `getMatchHistory(1, { matchId })`, `getMatchFeedback(matchId)`, `GameCard`, `useMatchResult`, `FeedbackMarkdown`, `TopBar`(value `"match-history"`)
- `FeedbackView` props: `{ match: MatchHistoryItem; feedback: MatchFeedback }`

- [ ] **Step 1:** `page.tsx`를 만든다. `params: Promise<{ matchId: string }>`를 받는다. 두 조회를 `Promise.all`로 하고, 내전이 없거나 feedback이 null이면 `notFound()`를 호출한다. `revalidate`는 export하지 않는다(동적 렌더링). 레이아웃은 `/match-history/page.tsx`와 같은 껍데기(`TopBar` + `max-w-[1400px]`)다.
- [ ] **Step 2:** `FeedbackView`를 만든다.
  - 헤더: `← 전적으로` 링크(`/match-history`), `YY.MM.DD dd` 날짜, `팀명 승수 : 승수 팀명`(`useMatchResult`)
  - 피드백이 하나도 없으면 "아직 피드백이 없어요"만 보여준다.
  - 총평이 있으면 `📋 총평` 카드에 `FeedbackMarkdown`
  - 판 탭: `MatchCard`의 탭 마크업과 같은 모양. 피드백이 있는 판은 📝 표시
  - 선택한 판: `🚫 밴픽` 섹션(`GameCard` + 밴픽 피드백, 없으면 "밴픽 피드백 없음"), 그 아래 `📝 경기 피드백` 섹션(없으면 "경기 피드백 없음")
- [ ] **Step 3:** `MatchCard`를 바꾼다. 응답 타입을 `MatchFeedback`으로 바꾸고, `<details>` 블록(현재 298~307행)을 지운다. 판 탭 📝은 `feedback?.games[game.id]` 기준이다. 피드백이 하나라도 있으면(`summary !== null || Object.keys(games).length > 0`) 펼친 영역 상단 버튼 줄에 `<Link href={`/match-history/${match.id}/feedback`}>📝 피드백 보기</Link>`를 둔다. 스타일은 기존 하이라이트 pill을 따른다.
- [ ] **Step 4:** `npm run lint && npx tsc --noEmit && npm test`가 모두 통과해야 한다.
- [ ] **Step 5: 수동 확인**(`npm run dev`)
  - `/match-history`에서 피드백이 있는 내전을 펼치면 "📝 피드백 보기"가 보이고, 없는 내전에는 안 보인다.
  - 링크로 이동하면 총평, 판 탭, 밴픽(밴·픽 표), 경기 피드백이 순서대로 보인다. 모바일 폭(375px)에서도 가로 스크롤이 탭에만 생긴다.
  - 피드백이 없는 내전 id로 직접 들어가면 "아직 피드백이 없어요", 없는 id로 들어가면 404가 나온다.
  - 스크린샷을 PR에 첨부한다(AGENTS.md).
- [ ] **Step 6:** 커밋한다. `feat(match-history): 내전 피드백 전용 페이지`
