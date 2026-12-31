# 코치 봇 API 가이드 (`/api/coach/*`)

LLM 기반 코치 봇이 동호회 내전 전적, 외부 메타, 과거 밴픽 피드백(`draftFeedback`)을 조회해 조합·밴픽을 조언할 수 있도록 열어둔 공개 읽기 전용 API입니다.

## 공통 규칙

- **인증**: 없음 (공개 읽기 전용, `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=3600`)
- **개인정보**: 선수 실명(`Player.name`)은 어떤 응답에도 포함하지 않으며, 게임 `nickname`만 노출합니다.
- **유연한 이름 입력**:
  - 맵: enum(`BattlefieldOfEternity`), 한글명(`영원의 전쟁터`), 약어(`영전`, `용둥`, `신단`, `저골` 등) 모두 허용
  - 영웅: enum(`ETC`, `LiMing`), 한글명(`정예 타우렌 족장`, `리밍`), 약어(`정타족`, `길바`, `모랄`, `해머` 등) 모두 허용
  - 플레이어: 닉네임 대소문자·공백 무시
- **기록 없음**: 승률(`winRate` 등), `avgKda`, 맵 `edge`는 해당 기록이 없으면 `0`이 아니라 `null`입니다. 승률은 무승부를 0.5승으로 셉니다.
- **자가 복구 에러**: 잘못된 맵이나 닉네임을 넘기면 `400`/`404` 응답의 `details.availableMaps` 또는 `details.availableNicknames`로 유효 목록을 반환해 봇이 즉시 재시도할 수 있습니다.

---

## 엔드포인트 목록

### 1. `GET /api/coach/catalog`
봇이 활동 중인 선수 목록, 맵 목록(내전 경기 수 순), 전체 영웅·역할 사전을 파악할 때 사용합니다.

- Query: `year` (선택, 4자리 연도 예: `2026`)
- 주요 반환: `players[]` (`nickname`, `totalGames`, `winRate`, `primaryRole`, `topHeroes`), `maps[]`, `heroes[]`, `roles[]`

### 2. `GET /api/coach/matchup` · `POST /api/coach/matchup`
경기 전 아군/상대 로스터와 맵(1~5개)을 받아 종합 밴픽 브리핑을 생성합니다.

- `GET` Query: `ally=닉1,닉2,...&enemy=닉3,닉4,...&maps=영전,신단` (`map` 단일 파라미터도 허용)
- `POST` JSON Body:
  ```json
  {
    "allyNicknames": ["닉1", "닉2", "닉3", "닉4", "닉5"],
    "enemyNicknames": ["닉6", "닉7", "닉8", "닉9", "닉10"],
    "maps": ["영전", "불지옥 신단"]
  }
  ```
- 주요 반환:
  - `allyTeam` / `enemyTeam`: 팀 승률, 최근 폼, 역할 커버리지·부족 포지션(`missingRoles`), 선호/약점 맵, 시너지 듀오, 선수별 주력·선택 맵 영웅 풀(`selectedMapPools`)·내전 피밴 기록(`targetBansReceived`)
  - `matchup.selectedMapPlans[]`: 맵별 유불리(`ALLY_HOME`/`EVEN`/`ENEMY_HOME`), 추천 밴/픽(내전 성적 + 피밴 + Heroes Profile 메타), 최근 해당 맵 밴픽 피드백(`recentMapFeedbacks`)
  - `matchup.playerMatchups[]`: 선수 간 맞대결 전적

### 3. `GET /api/coach/players/[nickname]`
특정 선수의 역할 숙련도, 영웅 풀, 맵별 성적, 피밴 이력, 최근 경기 폼을 상세 조회합니다.

- Query:
  - `map` (선택): 지정 시 `selectedMapFocus`에 해당 맵 영웅 풀과 맵 피밴 횟수를 별도 집계
  - `year` (선택): 4자리 연도
  - `recentLimit` (선택, 기본 `10`, 최대 `30`)

### 4. `GET /api/coach/maps/[map]`
특정 맵에서의 동호회 내전 메타와 외부(Heroes Profile) 메타, 최근 실제 밴픽/복기를 함께 조회합니다.

- Query:
  - `year` (선택)
  - `minGames` (선택, 기본 `3`)
  - `recentDrafts` (선택, 기본 `5`, 최대 `15`)
- 주요 반환: `scrimHeroStats` (픽률·밴률·선픽 횟수·장인 포함), `scrimMostBanned`, `scrimTopDuos`, `publicMeta` (`topHeroes`, `honeyPicks`), `recentDrafts[]` (`draftTimeline`, `draftFeedback`, `feedback`)

### 5. `GET /api/coach/heroes/[hero]`
특정 영웅의 동호회 장인 목록, 아군 시너지, 카운터/유리 상성, 맵별 성적, 외부 메타를 조회합니다.

- Query:
  - `map` (선택): 특정 맵 범위로 제한
  - `year` (선택)
  - `minGames` (선택, 기본 `2`)

### 6. `GET /api/coach/draft-reviews`
과거 경기의 밴픽 타임라인(`draftOrder`)과 복기(`draftFeedback`, `feedback`, `matchSummary`)를 조건별로 검색합니다.

- Query:
  - `map` (선택)
  - `player` (선택, 닉네임)
  - `hero` (선택, 픽 또는 밴에 등장한 경기)
  - `year` (선택)
  - `onlyWithFeedback` (선택, 기본 `true` — `false`면 피드백 없는 최근 밴픽도 포함)
  - `take` (선택, 기본 `10`, 최대 `30`)

---

## LLM Tool 매핑 권장 패턴

1. **초기 컨텍스트 / 이름 확인**: `get_coach_catalog` → `GET /api/coach/catalog`
2. **경기 전 밴픽/조합 조언**: `get_matchup_brief(ally, enemy, maps)` → `POST /api/coach/matchup`
3. **특정 선수 파고들기**: `get_player_profile(nickname, map?)` → `GET /api/coach/players/{nickname}`
4. **특정 맵 메타·조합 탐색**: `get_map_intel(map)` → `GET /api/coach/maps/{map}`
5. **특정 영웅 카운터·시너지·장인 확인**: `get_hero_intel(hero, map?)` → `GET /api/coach/heroes/{hero}`
6. **과거 밴픽 복기 근거 인용**: `search_draft_reviews(map?, player?, hero?)` → `GET /api/coach/draft-reviews`
