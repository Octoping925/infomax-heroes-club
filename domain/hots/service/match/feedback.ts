import { prisma } from "@/config/prisma";
import type { GameFeedback, MatchFeedback } from "@/domain/hots/types/match-contract";

/** 내전의 총평과 판별 경기·밴픽 피드백을 가져온다. 내전이 없으면 null. */
export async function getMatchFeedback(matchId: string): Promise<MatchFeedback | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      summary: true,
      games: { select: { id: true, feedback: true, draftFeedback: true } },
    },
  });
  if (!match) {
    return null;
  }

  const games: Record<string, GameFeedback> = {};
  for (const game of match.games) {
    const entry: { feedback?: string; draftFeedback?: string } = {};
    if (game.feedback !== null) entry.feedback = game.feedback;
    if (game.draftFeedback !== null) entry.draftFeedback = game.draftFeedback;
    if (Object.keys(entry).length > 0) games[game.id] = entry;
  }

  return { summary: match.summary, games };
}
