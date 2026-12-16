import type { FeedbackTarget, GameFeedback, MatchFeedback } from "@/domain/hots/types/match-contract";

const GAME_FIELD = { game: "feedback", draft: "draftFeedback" } as const;

/** 선택한 종류·판에 저장된 본문. 없으면 빈 문자열. */
export function savedTextOf(feedback: MatchFeedback | null, target: FeedbackTarget, gameId: string): string {
  if (!feedback) return "";
  if (target === "summary") return feedback.summary ?? "";
  return feedback.games[gameId]?.[GAME_FIELD[target]] ?? "";
}

/** 저장 응답을 피드백 묶음에 반영한다. text가 null이면 그 칸을 지운다. */
export function applySavedText(
  feedback: MatchFeedback,
  target: FeedbackTarget,
  gameId: string | null,
  text: string | null,
): MatchFeedback {
  if (target === "summary") {
    return { ...feedback, summary: text };
  }
  if (!gameId) {
    return feedback;
  }

  const { [gameId]: current, ...rest } = feedback.games;
  const updated: { feedback?: string; draftFeedback?: string } = { ...current };
  if (text === null) {
    delete updated[GAME_FIELD[target]];
  } else {
    updated[GAME_FIELD[target]] = text;
  }

  const games: Record<string, GameFeedback> = Object.keys(updated).length > 0 ? { ...rest, [gameId]: updated } : rest;
  return { ...feedback, games };
}
