# 판별 피드백 문서 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 판(Game)마다 마크다운 피드백을 DB에 저장하고, `/match-history`에서 열람하고, `/admin/match/feedback`에서 입력한다.

**Architecture:** `games.feedback TEXT NULL` 칼럼 하나를 둔다. `/api/matches/[matchId]/feedback`의 GET(공개)과 PUT(proxy 관리자 인증)으로 읽고 쓴다. 클라이언트는 내전을 펼칠 때 피드백을 지연 로드한다.

**Tech Stack:** Next 16 App Router, Prisma 7 (Postgres), react-markdown + remark-gfm(설치됨), vitest, Tailwind 4

**Spec:** `docs/superpowers/specs/2026-12-15-game-feedback-design.md`

## Global Constraints
- 새 의존성은 추가하지 않는다.
- 최대 길이는 50,000자다. 앞뒤 공백을 trim한 결과가 빈 문자열이면 null로 저장한다.
- 피드백 본문은 ISR 페이로드(`getMatchHistory`)에 넣지 않는다.
- 2-space, 쌍따옴표, trailing comma를 지키고 `any`는 쓰지 않는다.

## Review Focus
1. 다른 내전의 gameId를 PUT으로 보낸 경우 → 404를 반환하고 쓰지 않는다. (Task 2 테스트)
2. 공백만 있는 본문 → 피드백을 삭제(null)한다. (Task 2 테스트)
3. 50,000자를 넘는 본문 → 400을 반환한다. (Task 2 테스트)
4. 마크다운 안의 raw HTML / `<script>` → react-markdown은 기본값으로 HTML을 렌더링하지 않는다. `rehype-raw`를 추가하지 않는다.
5. 피드백 GET이 실패한 경우 → 전적 화면은 정상으로 두고 피드백 영역만 숨긴다.

---

### Task 1: 스키마 + 마이그레이션

**Files:**
- Modify: `prisma/schema.prisma` (model Game: `winnerTeamNumber` 아래)
- Create: `prisma/migrations/20261215120000_add_game_feedback/migration.sql`
- Modify: `generated/prisma/**` (prisma generate 결과)

- [ ] `feedback String? // 판별 피드백 마크다운` 칼럼을 추가한다.
- [ ] migration.sql: `-- AlterTable\nALTER TABLE "games" ADD COLUMN "feedback" TEXT;`
- [ ] `npx prisma generate && npm run ts:check`를 실행한다. 통과해야 한다.
- [ ] Commit: `feat(db): 판별 피드백 칼럼 추가`

### Task 2: 피드백 API

**Files:**
- Create: `app/api/matches/[matchId]/feedback/route.ts`
- Test: `app/api/matches/[matchId]/feedback/route.spec.ts` (highlights/route.spec.ts의 mock 패턴)

**Interfaces:**
- Produces: `GET → 200 { feedbacks: Record<string, string> }` (피드백 있는 판만 포함)
- Produces: `PUT body { gameId: string; feedback: string | null } → 200 { success: true; gameId: string; feedback: string | null }`. 오류는 `{ error: string }`

- [ ] 실패하는 테스트를 작성한다:
  - `GET은 피드백 있는 판만 gameId→본문 맵으로 반환한다`: `game.findMany`가 `[{id:"g1",feedback:"# a"}]`을 반환하면 `{ feedbacks: { g1: "# a" } }`이고, where가 `{ matchId: "m1", feedback: { not: null } }`인지 확인한다.
  - `PUT은 gameId가 없으면 400`
  - `PUT은 50000자 초과 시 400`
  - `PUT은 다른 내전의 판이면 404`: `game.findUnique`가 `{ matchId: "other" }`을 반환하면 update를 호출하지 않는다.
  - `PUT은 공백뿐인 본문을 null로 저장한다`: update data가 `{ feedback: null }`인지 확인한다.
  - `PUT은 본문을 trim 없이 저장한다`: 마크다운의 앞 공백이 의미를 가질 수 있으므로 trim은 빈 문자열 판정에만 쓴다.
- [ ] `npx vitest run app/api/matches/\[matchId\]/feedback`를 실행한다. FAIL이어야 한다.
- [ ] 구현한다: GET은 `prisma.game.findMany({ where, select: { id, feedback } })`, PUT은 `findUnique({ where: { id: gameId }, select: { matchId } })`로 확인한 뒤 `update`한다. 응답에는 `Cache-Control: no-store`를 붙인다.
- [ ] 같은 명령을 다시 실행한다. PASS여야 한다.
- [ ] Commit: `feat(api): 판별 피드백 조회·저장 API`

### Task 3: 공용 마크다운 렌더러 + 전적 화면 열람

**Files:**
- Create: `components/FeedbackMarkdown.tsx`: `export function FeedbackMarkdown({ markdown }: { readonly markdown: string })`. `ReactMarkdown` + `remarkGfm`을 쓰고, h1~h3, p, ul/ol/li, a(새 탭), code/pre, table, blockquote에 Tailwind 클래스를 지정하는 components 맵을 둔다.
- Modify: `app/match-history/components/MatchCard.tsx`

- [ ] MatchCard에 `feedbacks: Record<string, string> | null` state를 둔다. `isExpanded`가 처음 true가 될 때 한 번 `GET /api/matches/${match.id}/feedback`를 호출하고, 실패하면 `{}`로 처리한다.
- [ ] 판 탭: `feedbacks?.[game.id]`가 있으면 맵 이름 뒤에 ` 📝`를 붙인다.
- [ ] `<GameCard>` 아래에 선택한 판의 피드백이 있으면 `<details open className=...><summary>📝 피드백</summary><FeedbackMarkdown markdown=.../></details>`를 렌더링한다.
- [ ] `npm run ts:check && npm run lint`를 실행한다. 통과해야 한다.
- [ ] Commit: `feat(match-history): 판별 피드백 표시`

### Task 4: 관리자 입력기

**Files:**
- Create: `app/admin/match/feedback/page.tsx` (`app/admin/match/video/page.tsx`의 구조를 따른다: 내전 목록 fetch, 검색, `resolveDeepLinkedMatch`, SaveResult)
- Modify: `app/admin/page.tsx` ("내전 후" links에 `{ href: "/admin/match/feedback", label: "판별 피드백", desc: "판마다 마크다운 피드백 입력" }`을 추가)

- [ ] 내전을 선택하면 GET으로 피드백을 불러오고, 판 탭(G1·맵)으로 선택한다.
- [ ] textarea(monospace, 약 20행)와 `<input type="file" accept=".md,text/markdown,text/plain">`를 둔다. 파일을 고르면 `await file.text()`로 textarea를 채운다.
- [ ] "미리보기" 토글을 누르면 `FeedbackMarkdown`을 보여준다.
- [ ] 저장하면 PUT을 보내고, 성공 시 로컬 feedbacks 맵을 갱신한다. 빈 값으로 저장하면 "삭제되었습니다"를 표시한다. 다른 판으로 바꾸기 전에 저장하지 않은 변경이 있으면 `confirm()`으로 확인한다.
- [ ] `npm run ts:check && npm run lint && npm test`를 실행한다. 모두 통과해야 한다.
- [ ] Commit: `feat(admin): 판별 피드백 입력기`

### Task 5: 수동 검증
- [ ] `.env.local` DB에 `npx prisma migrate dev`를 실행한다. 이미 적용되어 있으면 건너뛴다.
- [ ] `npm run dev`를 실행한다. `/admin/match/feedback`에서 G1에 표/코드블록이 들어간 md를 저장한 뒤, `/match-history`에서 해당 내전을 펼쳐 G1 📝과 렌더링을 확인한다.
- [ ] 빈 값으로 저장해 삭제되는지 확인하고, `<script>alert(1)</script>` 입력이 실행되지 않는지 확인한다.
