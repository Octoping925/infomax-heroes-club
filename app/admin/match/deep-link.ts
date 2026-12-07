import type { MatchHistoryItem } from "@/domain/hots/types/match-contract";

/**
 * 보정 페이지를 ?matchId=로 열었을 때 그 내전을 선택한다.
 * 최근 목록에 없는 오래된 내전이면 단건으로 불러와 목록 맨 앞에 붙인다.
 */
export async function resolveDeepLinkedMatch(
  matches: MatchHistoryItem[],
): Promise<{ readonly matches: MatchHistoryItem[]; readonly matchId: string }> {
  const matchId = new URLSearchParams(window.location.search).get("matchId") ?? "";
  if (!matchId || matches.some((match) => match.id === matchId)) return { matches, matchId };

  const response = await fetch(`/api/matches?matchId=${encodeURIComponent(matchId)}`, { cache: "no-store" });
  const found: MatchHistoryItem[] = response.ok ? await response.json() : [];
  return found.length > 0 ? { matches: [...found, ...matches], matchId } : { matches, matchId: "" };
}
