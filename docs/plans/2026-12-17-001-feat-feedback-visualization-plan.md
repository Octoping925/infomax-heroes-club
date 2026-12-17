---
title: 피드백 시각화 및 가독성 개선 - 구현 로드맵
type: feat
date: 2026-12-17
---

# 피드백 시각화 및 가독성 개선 - 구현 로드맵

## 1. 배경 및 방향성

현재 내전 피드백(경기 피드백·밴픽 피드백·총평)은 AI에게 Markdown 결과를 받아 DB에 저장한 뒤 [FeedbackMarkdown.tsx](../../components/FeedbackMarkdown.tsx)로 렌더링하고 있다. 밴픽 탭은 [FeedbackView.tsx](../../app/match-history/[matchId]/feedback/FeedbackView.tsx)에서 리플레이 기반 `DraftTimeline`을 함께 보여주어 가독성이 좋지만, 본문과 경기 피드백은 긴 줄글 위주여서 한눈에 파악하기 어렵다.

### 핵심 의사결정

1. **AI 결과물 포맷은 HTML이 아닌 Markdown을 유지한다.**
   - AI가 HTML을 직접 생성하면 매 판 디자인·색상·반응형이 제각각이 되고, 내부 영웅 초상화(`HERO_CATALOG`)를 일관되게 쓰기 어렵다.
   - `rehype-raw`를 금지해 둔 현재 보안 경계(XSS 방지)를 그대로 유지한다.
   - 관리자 페이지([page.tsx](../../app/admin/match/feedback/page.tsx))에서의 수동 수정과 향후 UI 리뉴얼 시 과거 피드백 일괄 스타일 반영이 쉽다.
2. **"앱이 직접 그릴 것"과 "AI가 쓸 것"을 분리한다.**
   - **앱(DB·리플레이 데이터)**: 전장, 승패, 조합, 밴픽 순서(`DraftTimeline`), 팀별 스탯 비교, 시간대별 레벨/킬 추이 등 확정된 팩트.
   - **AI(Markdown + 경량 시각화 블록)**: 왜 이 밴픽을 했는지, 어느 시점에 왜 갈렸는지, 선수별 잘한 점/고칠 점 등 해석과 코칭.
3. **점진적 적용과 100% 하위 호환을 보장한다.**
   - 기존에 DB에 저장된 일반 Markdown 피드백도 깨지지 않고 그대로(가능하면 더 보기 좋게) 렌더링되어야 한다.
   - 커스텀 시각화 블록이 AI 출력 오류로 파싱에 실패해도 일반 코드블록으로 안전하게 폴백한다.

---

## 2. 구현 순서 요약

각 단계는 독립적으로 배포·검증할 수 있으며, **적은 공수로 체감 효과가 큰 순서**로 배치했다.

| 단계 | 핵심 내용 | DB 스키마 변경 | 과거 MD 적용 |
| --- | --- | --- | --- |
| **Phase 1** | 프롬프트 스캔성 개선 + `FeedbackMarkdown` 리치 스타일링(섹션 카드·목차·인라인 뱃지) | 없음 | 즉시 적용 (스타일/뱃지) |
| **Phase 2** | 경기 피드백 상단 DB 기반 요약 위젯(조합 스트립 + 팀 스탯 비교 바) | 없음 | 즉시 적용 |
| **Phase 3** | Markdown 커스텀 코드블록 위젯(`timeline`, `compare`, `players`) 도입 | 없음 | 신규 피드백부터 적용 |
| **Phase 4** | 리플레이 시계열 파싱 저장 + `recharts` 경기 흐름(레벨·킬) 그래프 | 있음 | 신규 리플레이부터 적용 |

---

## 3. 단계별 상세 구현 계획

### Phase 1. 프롬프트 포맷 개선 + `FeedbackMarkdown` 리치 스타일링

가장 적은 공수로 줄글 피로도를 낮추는 단계. 기존에 저장된 모든 피드백에도 렌더링 개선 효과가 바로 반영된다.

#### 1-1. 프롬프트 스캔성 규칙 추가
- **대상 파일**: [replay-feedback-prompt.ts](../../app/admin/match/feedback/replay-feedback-prompt.ts)
- **변경 내용**:
  - `INTRO`, `DRAFT_INTRO`, `SUMMARY_GUIDE`의 작성 방향에 가독성 규칙 추가:
    - 맨 위 한 줄 총평은 인용구(`>`)로 작성
    - 한 불릿은 2문장 이내, 핵심 결론을 `**볼드**`로 먼저 쓰고 근거를 뒤에 붙이기
    - 밴 의도·조합 상성·팀별 비교는 줄글 대신 GFM 표(`| 항목 | A팀 | B팀 |`) 적극 활용
  - 밴픽 프롬프트(`DRAFT_INTRO`)의 `1. 밴픽 요약`에서 이미 왼쪽 `DraftTimeline`이 보여주는 전체 순서 줄글 나열을 축소하고 **"핵심 밴픽 포인트 3줄"** 중심으로 변경
  - 경기 프롬프트(`INTRO`)의 `1. 경기 요약`도 상단 UI와 중복되는 단순 명단 나열 대신 **"한 줄 총평 + 승패 결정 요인"** 중심으로 압축

#### 1-2. 섹션 카드 분리 + 상단 점프 목차(TOC)
- **대상 파일**: [FeedbackMarkdown.tsx](../../components/FeedbackMarkdown.tsx), [FeedbackView.tsx](../../app/match-history/[matchId]/feedback/FeedbackView.tsx)
- **변경 내용**:
  - 마크다운을 `##` (H2) 기준으로 섹션 단위 분리해 각각 독립된 카드로 렌더링하거나, H2 헤더에 명확한 시각 구분선·배지 스타일 부여
  - H2가 3개 이상이면 상단에 점프 목차 칩(`경기 요약 · 경기 흐름 · 팀별 피드백 · 선수별 피드백`) 노출 (모바일 가로 스크롤 지원)
  - `blockquote`를 강조 Callout 카드(좌측 포인트 보더 + 은은한 배경)로 업그레이드
  - `table` 헤더/짝수 행 대비를 높여 비교표 가독성 개선

#### 1-3. 인라인 자동 하이라이팅 (영웅 아이콘 · 팀 컬러 · 시간 칩)
- **대상 파일**: [FeedbackMarkdown.tsx](../../components/FeedbackMarkdown.tsx) (필요 시 `components/feedback/` 하위로 모듈 분리)
- **활용 자원**: 기존 [HERO_BY_KOREAN_NAME](../../domain/hots/constants/korean-name-lookups.ts), [HERO_CATALOG](../../domain/hots/constants/hero-catalog.ts)
- **변경 내용**:
  - `FeedbackMarkdown`에 선택적 컨텍스트 prop 전달: `teamNames?: { 1: string; 2: string }`
  - 일반 텍스트 노드(코드블록·링크 제외)에서 아래 패턴을 인라인 React 요소로 치환:
    1. **영웅명** (`HERO_BY_KOREAN_NAME` 기준 긴 이름 우선 매칭): 18px 영웅 초상화 + 굵은 텍스트 뱃지 (단, 다른 한국어 단어의 일부로 오매칭되지 않도록 경계 조건 검증 및 단위 테스트 작성)
    2. **팀 이름** (`teamNames[1]`, `teamNames[2]`): 1팀 `text-cyan-300`, 2팀 `text-fuchsia-300` 강조
    3. **경기 시간** (`\b\d{1,2}:\d{2}\b`): `tabular-nums` 모노스페이스 시간 칩 스타일
- **검증**:
  - 인라인 치환 순수 함수에 대한 `*.spec.ts` 단위 테스트(영웅명 오매칭 방지, 코드블록 내부 미치환, 팀명/시간 중첩 케이스)
  - 기존 피드백 화면 및 관리자 미리보기 화면 확인

---

### Phase 2. 경기 피드백 상단 DB 기반 요약 위젯 (스키마 변경 없음)

현재 경기 피드백 탭에서는 `GameCard`가 맨 아래 `<details>`에 접혀 있어, 텍스트를 읽으며 조합과 스탯을 대조하기 어렵다. 이미 DB에 저장된 `MatchHistoryGame` 데이터만으로 상단 시각화를 먼저 붙인다.

- **대상 파일**: [FeedbackView.tsx](../../app/match-history/[matchId]/feedback/FeedbackView.tsx), 신규 컴포넌트(예: `app/match-history/[matchId]/feedback/GameOverviewStrip.tsx`)
- **구현 내용**:
  - 경기 피드백 탭 상단에 **경기 요약 스트립** 상시 노출:
    1. **양 팀 조합 & 레벨 요약**: 팀 컬러(`cyan`/`fuchsia`) + 승패 + 최종 팀 레벨 + 5명 영웅 초상화·실명 한 줄 표시
    2. **팀 합산 지표 비교 바** (좌우 대칭 horizontal bar): 영웅 피해, 공성 피해, 치유량, 경험치 기여, 총 킬/데스
    3. 하단 `<details>`의 `GameCard`는 "선수별 상세 기록·특성 보기"로 역할 명확화
  - 넓은 화면(`lg:`)에서는 밴픽 탭의 `DraftTimeline`처럼 왼쪽 sticky 요약 카드 + 오른쪽 피드백 본문 2컬럼 레이아웃 적용 여부 검토
- **검증**:
  - 데스크톱/모바일 뷰포트에서 기존 경기 피드백 탭 레이아웃 확인

---

### Phase 3. Markdown 커스텀 코드블록 위젯 도입

MD 포맷을 그대로 유지하면서 AI가 작성한 해석을 전용 UI 위젯으로 시각화하는 핵심 단계.

#### 3-1. 공통 파서 및 폴백 아키텍처
- **대상 파일**: `components/feedback/blocks/` (신규 디렉토리), [FeedbackMarkdown.tsx](../../components/FeedbackMarkdown.tsx)
- **설계 원칙**:
  - 별도 YAML 의존성을 늘리지 않고 **JSON 코드블록**을 우선 채택 (`JSON.parse` + 명시적 타입 가드 검증).
  - `FeedbackMarkdown`의 `pre`/`code` 렌더러가 `className="language-<blockType>"`를 감지해 전용 컴포넌트로 라우팅.
  - JSON 파싱 또는 스키마 검증에 실패하면 에러를 던지지 않고 기존 `<pre><code>` 블록으로 그대로 폴백(Graceful Degradation).

#### 3-2. 우선 도입할 블록 3종

1. **경기 흐름 타임라인 (`timeline`)** — 경기 피드백용
   ```json
   [
     { "time": "03:45", "team": 1, "tag": "승부처", "title": "첫 제단 한타 대승", "detail": "탱커 선진입으로 3킬 후 10레벨 선점" }
   ]
   ```
   - 렌더링: 시간 축 + 팀 컬러 포인트 + 태그 뱃지(`승부처`/`오브젝트`/`한타`/`실수`) + 요약 카드.

2. **조합/역량 비교 바 (`compare`)** — 밴픽 피드백·총평용
   ```json
   {
     "metrics": [
       { "label": "한타력", "team1": 4, "team2": 3, "note": "광역 CC 우위" },
       { "label": "라인클리어", "team1": 2, "team2": 5 }
     ]
   }
   ```
   - 렌더링: 중앙 라벨 기준 좌(`team1`, cyan)·우(`team2`, fuchsia) 5점 게이지 바 + 짧은 코멘트.

3. **선수별 피드백 카드 (`players`)** — 경기 피드백·총평용
   ```json
   [
     { "name": "홍길동", "hero": "요한나", "team": 1, "good": ["시야 장악 우수"], "improve": ["궁극기 타이밍 지연"] }
   ]
   ```
   - 렌더링: 팀별 2컬럼 카드 그리드, `HERO_BY_KOREAN_NAME`으로 영웅 초상화 자동 매칭, 잘한 점(초록)/고칠 점(주황) 리스트 분리.

#### 3-3. 프롬프트 및 관리자 미리보기 연동
- **대상 파일**: [replay-feedback-prompt.ts](../../app/admin/match/feedback/replay-feedback-prompt.ts), [page.tsx](../../app/admin/match/feedback/page.tsx)
- **변경 내용**:
  - 경기·밴픽 프롬프트에 위 블록의 JSON 스키마와 짧은 작성 예시를 추가.
  - 관리자 페이지의 "미리보기" 버튼은 이미 `FeedbackMarkdown`을 공용으로 쓰므로, 붙여넣은 뒤 위젯이 정상 렌더링되는지 즉시 확인 가능.
  - 블록 파싱 실패 시 관리자 미리보기 화면에서만 가벼운 경고 배지("JSON 형식 오류로 일반 코드로 표시됨")를 띄우는 옵션 추가 검토.
- **검증**:
  - 각 블록 파서의 정상/누락필드/깨진 JSON 케이스 `*.spec.ts` 단위 테스트
  - 실제 AI 출력 샘플로 관리자 미리보기 및 `/match-history/[matchId]/feedback` 렌더 확인

---

### Phase 4. 리플레이 시계열 데이터 기반 차트 (선택적 확장)

밴픽의 `DraftTimeline`처럼 경기 피드백에도 리플레이 원천 데이터 기반의 인터랙티브 그래프를 고정 배치하는 단계. **DB 마이그레이션이 필요**하므로 Phase 1~3 운영 후 필요성을 확인하고 진행한다.

- **대상 영역**:
  - `domain/hots/replay/` — 리플레이 디코딩 시 아래 시계열 추출:
    - 분 단위(또는 이벤트 단위) 양 팀 누적 경험치 / 레벨 도달 시각
    - 영웅 킬·데스 이벤트 타임스탬프 (팀, 킬러/데스 선수)
    - 주요 오브젝트·구조물 파괴 타임스탬프 (가능 범위 내)
  - `prisma/schema.prisma` + 마이그레이션 — `Game` 모델에 경량 시계열 컬럼(예: `timeline Json?`) 추가
  - `app/match-history/[matchId]/feedback/` — 이미 설치된 `recharts`로 **시간대별 레벨·경험치 격차 차트 + 킬/오브젝트 마커** 컴포넌트 구현
- **효과**:
  - 경기 탭 상단에 그래프가 고정되므로, AI 경기 피드백은 "08:30 경험치 역전 구간에 무슨 일이 있었는지" 해석하는 역할에 완전히 집중할 수 있다.
- **주의사항**:
  - Vercel 리플레이 파싱 응답 payload 상한(4.5 MB)과 확정 요청 상한을 넘지 않도록 시계열 데이터는 초당 원시 이벤트가 아닌 **집계된 경량 포인트**(예: 30초~1분 간격 + 주요 이벤트)만 저장한다.
  - 기존 DB에 저장된 과거 경기는 `timeline = null`이므로 차트 영역을 자연스럽게 생략한다.

---

## 4. 공통 검증 기준

각 Phase 완료 시 아래 항목을 확인한다.

- `npm test` — 신규 파서·하이라이터·블록 검증 단위 테스트 통과
- `npm run ts:check` — TypeScript `strict` 모드 오류 없음 (`any` 금지)
- `npm run lint` — Biome 린트·접근성 규칙 통과
- `npm run build` — 프로덕션 빌드 성공
- 수동 확인:
  - `/match-history/[matchId]/feedback` (총평 / 경기 / 밴픽 탭, 데스크톱 및 모바일 폭)
  - `/admin/match/feedback` (프롬프트 복사 내용, 편집 ↔ 미리보기 전환)
  - 과거에 저장된 일반 Markdown 피드백이 깨지지 않고 정상 표시되는지 확인
