/** 팀 이름은 팀장 이름에서 성을 뺀 뒤 "팀"을 붙인다. (예: 문영채 → 영채팀) */
export function teamNameOf(leaderName: string): string {
  return `${leaderName.slice(1)}팀`;
}
