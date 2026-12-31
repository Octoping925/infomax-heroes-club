import type { MatchResultSummary } from "@/domain/dooray/match-result-message";
import { MAP_CATALOG } from "@/domain/hots/constants";
import { isSideSwapped, swapTeamNumber } from "@/domain/hots/service/match/common";
import { formatKoreanDateInput } from "@/domain/hots/utils/player-withdrawal";
import type { PrismaClient } from "@/generated/prisma/client";

export async function loadMatchResultSummary(
  prisma: PrismaClient,
  matchId: string,
): Promise<MatchResultSummary | null> {
  const match = await prisma.match.findUnique({
    where: { id: matchId },
    select: {
      type: true,
      playedAt: true,
      winnerTeamNumber: true,
      teams: {
        orderBy: { teamNumber: "asc" },
        select: {
          id: true,
          teamNumber: true,
          leader: { select: { nickname: true } },
          members: { select: { player: { select: { nickname: true } } } },
        },
      },
      games: {
        orderBy: { gameNumber: "asc" },
        select: {
          gameNumber: true,
          map: true,
          gameLength: true,
          winnerTeamNumber: true,
          teams: {
            select: {
              teamNumber: true,
              sourceMatchTeamId: true,
              members: { select: { takedowns: true, player: { select: { nickname: true } } } },
            },
          },
        },
      },
    },
  });
  if (!match) return null;

  const takedownsByNickname = new Map<string, number>();
  for (const game of match.games) {
    for (const member of game.teams.flatMap((team) => team.members)) {
      const nickname = member.player.nickname;
      takedownsByNickname.set(nickname, (takedownsByNickname.get(nickname) ?? 0) + member.takedowns);
    }
  }
  const top = Array.from(takedownsByNickname).toSorted((a, b) => b[1] - a[1])[0];

  return {
    type: match.type,
    playedAt: formatKoreanDateInput(match.playedAt),
    winnerTeamNumber: match.winnerTeamNumber,
    teams: match.teams.map((team) => ({
      teamNumber: team.teamNumber,
      leaderNickname: team.leader.nickname,
      memberNicknames: team.members.map((m) => m.player.nickname).toSorted((a, b) => a.localeCompare(b, "ko")),
    })),
    games: match.games.map((game) => ({
      gameNumber: game.gameNumber,
      mapName: MAP_CATALOG[game.map].nameKo,
      gameLength: game.gameLength,
      winnerTeamNumber: isSideSwapped(match.teams, game.teams)
        ? swapTeamNumber(game.winnerTeamNumber)
        : game.winnerTeamNumber,
    })),
    topTakedowns: top && top[1] > 0 ? { nickname: top[0], takedowns: top[1] } : null,
  };
}
