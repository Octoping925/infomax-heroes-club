# 판별 피드백 문서 (Game Feedback)

## 의도
운영자가 내전의 각 판(Game)마다 마크다운 피드백 문서를 직접 작성한다. 사이트는 이를 DB에 저장하고 `/match-history`에서 보여준다. 작성은 관리자 입력기에서 한다.

## 목표 / 비목표
- 목표: 판 단위 저장, 내전 전적에서 열람, 관리자 입력기(붙여넣기 / `.md` 불러오기 / 미리보기)
- 비목표: 수정 이력, 작성자 여러 명, 자동 생성, 댓글

## 접근 방식
- **채택: `Game.feedback String?` 칼럼.** 판:문서가 1:1이고, 판을 삭제하면 피드백도 함께 사라진다.
- 기각: 별도 `GameFeedback` 테이블. 이력이나 작성자 여러 명이 필요할 때 다시 검토한다.
- 기각: 내전 목록 페이로드에 본문 포함. ISR 페이지(내전 200개)가 무거워진다. 본문은 내전을 펼칠 때 지연 로드한다. 판 탭은 펼친 뒤에만 보이므로 목록에 `hasFeedback` 플래그도 두지 않는다.

## 설계
- 스키마: `Game.feedback String?` + 마이그레이션 1개
- `GET /api/matches/[matchId]/feedback` → `{ feedbacks: Record<gameId, string> }`. 공개 API이며, proxy는 GET을 통과시킨다.
- `PUT /api/matches/[matchId]/feedback` `{ gameId, feedback }`. proxy가 관리자 인증을 건다. 빈 문자열이면 null로 저장(삭제)하고, gameId가 해당 match 소속인지 검증한다. 본문은 ISR 페이로드에 없으므로 revalidate는 하지 않는다.
- `/match-history`: 피드백이 있는 판의 탭에 📝을 표시한다. 내전을 펼치면 피드백을 가져오고, 선택한 판의 피드백을 GameCard 아래 `<details>`로 렌더링한다(react-markdown + remark-gfm).
- `/admin/match/feedback`: 내전 선택 → 판 선택 → textarea / `.md` 파일 입력 → 미리보기 → 저장. 관리자 홈의 "경기 입력" 묶음에 링크를 추가한다.

## 구현자 재량
- 마크다운 스타일링 세부(가이드 페이지 스타일 재사용 여부)
- 최대 길이: 50,000자 (구현자 결정)
