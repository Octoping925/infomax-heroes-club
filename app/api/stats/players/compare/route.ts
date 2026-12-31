import type {
  PlayerCompareRelationResponse,
  RecentResultChar,
  RivalryRecentResult,
  RivalryTopMap,
} from "@/app/api/stats/types";
import { buildPlayedAtYearFilter, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateHeadToHeadRate,
  createResultCounts,
  NEUTRAL_WIN_RATE,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { prisma } from "@/config/prisma";
import { GameMap, GameResult } from "@/domain/hots/models";
import { calculateGameResult } from "@/domain/hots/service/match/common";
import { round } from "es-toolkit";
import { NextResponse } from "next/server";

/**
 * 1:1 선수 비교용 맞대결 / 같은 팀 관계 조회
 * GET /api/stats/players/compare?a=<playerId>&b=<playerId>&year=...
 */
export async function GET(request: Request): Promise<NextResponse<PlayerCompareRelationResponse | { error: string }>> {
  const { searchParams } = new URL(request.url);
  const playerAId = searchParams.get("a")?.trim() ?? "";
  const playerBId = searchParams.get("b")?.trim() ?? "";
  const year = parseYearParam(searchParams.get("year"));

  if (!playerAId || !playerBId || playerAId === playerBId) {
    return NextResponse.json({ error: "서로 다른 두 선수를 선택해주세요." }, { status: 400 });
  }

  const playedAt = buildPlayedAtYearFilter(year);

  const matches = await prisma.match.findMany({
    where: {
      ...(playedAt ? { playedAt } : {}),
      teams: {
        some: {
          members: {
            some: {
              playerId: { in: [playerAId, playerBId] },
            },
          },
        },
      },
    },
    orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
    select: {
      winnerTeamNumber: true,
      teams: {
        select: {
          teamNumber: true,
          members: {
            select: {
              playerId: true,
            },
          },
        },
      },
      games: {
        select: {
          map: true,
          winnerTeamNumber: true,
          teams: {
            select: {
              teamNumber: true,
              members: {
                select: {
                  playerId: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const individualA = createResultCounts();
  const individualB = createResultCounts();
  const sameTeamCounts = createResultCounts();
  const sameTeamRecent5: RecentResultChar[] = [];

  let h2hMatches = 0;
  let winsA = 0;
  let winsB = 0;
  let h2hDraws = 0;
  const h2hRecent5: RivalryRecentResult[] = [];
  const opponentMapCounts = new Map<GameMap, { games: number; winsA: number; winsB: number; draws: number }>();

  for (const match of matches) {
    let teamNumA: number | null = null;
    let teamNumB: number | null = null;

    for (const team of match.teams) {
      for (const member of team.members) {
        if (member.playerId === playerAId) teamNumA = team.teamNumber;
        if (member.playerId === playerBId) teamNumB = team.teamNumber;
      }
    }

    if (teamNumA !== null) {
      updateCountsByResult(individualA, calculateGameResult(teamNumA, match.winnerTeamNumber));
    }
    if (teamNumB !== null) {
      updateCountsByResult(individualB, calculateGameResult(teamNumB, match.winnerTeamNumber));
    }

    if (teamNumA === null || teamNumB === null) continue;

    if (teamNumA === teamNumB) {
      const result = calculateGameResult(teamNumA, match.winnerTeamNumber);
      updateCountsByResult(sameTeamCounts, result);
      if (sameTeamRecent5.length < 5) {
        sameTeamRecent5.push(result === GameResult.WIN ? "W" : result === GameResult.LOSE ? "L" : "D");
      }
    } else {
      h2hMatches += 1;
      const resultForA = calculateGameResult(teamNumA, match.winnerTeamNumber);
      if (resultForA === GameResult.WIN) {
        winsA += 1;
        if (h2hRecent5.length < 5) h2hRecent5.push("A");
      } else if (resultForA === GameResult.LOSE) {
        winsB += 1;
        if (h2hRecent5.length < 5) h2hRecent5.push("B");
      } else {
        h2hDraws += 1;
        if (h2hRecent5.length < 5) h2hRecent5.push("D");
      }

      for (const game of match.games) {
        let gTeamA: number | null = null;
        let gTeamB: number | null = null;
        for (const team of game.teams) {
          for (const member of team.members) {
            if (member.playerId === playerAId) gTeamA = team.teamNumber;
            if (member.playerId === playerBId) gTeamB = team.teamNumber;
          }
        }
        if (gTeamA !== null && gTeamB !== null && gTeamA !== gTeamB) {
          const map = game.map as GameMap;
          const entry = opponentMapCounts.get(map) ?? { games: 0, winsA: 0, winsB: 0, draws: 0 };
          entry.games += 1;
          if (game.winnerTeamNumber === null) entry.draws += 1;
          else if (game.winnerTeamNumber === gTeamA) entry.winsA += 1;
          else entry.winsB += 1;
          opponentMapCounts.set(map, entry);
        }
      }
    }
  }

  const sameStats = buildWinRateStatsFromCounts(sameTeamCounts);
  const winRateIndA = buildWinRateStatsFromCounts(individualA).winRate ?? NEUTRAL_WIN_RATE;
  const winRateIndB = buildWinRateStatsFromCounts(individualB).winRate ?? NEUTRAL_WIN_RATE;
  const expectedWinRate = round((winRateIndA + winRateIndB) / 2, 1);
  const synergyLift = sameStats.winRate !== null ? round(sameStats.winRate - expectedWinRate, 1) : 0;

  const winRateA = calculateHeadToHeadRate(winsA, winsB);
  const winRateB = calculateHeadToHeadRate(winsB, winsA);

  let topOpponentMap: RivalryTopMap | null = null;
  for (const [map, entry] of opponentMapCounts.entries()) {
    if (!topOpponentMap || entry.games > topOpponentMap.games) {
      topOpponentMap = { map, ...entry };
    }
  }

  return NextResponse.json(
    {
      playerAId,
      playerBId,
      headToHead: {
        matches: h2hMatches,
        winsA,
        winsB,
        draws: h2hDraws,
        winRateA,
        winRateB,
        recent5: h2hRecent5,
      },
      sameTeam: {
        matches: sameStats.totalGames,
        wins: sameStats.wins,
        losses: sameStats.losses,
        draws: sameStats.draws,
        winRate: sameStats.winRate,
        expectedWinRate,
        synergyLift,
        recent5: sameTeamRecent5,
      },
      topOpponentMap,
    },
    { headers: STATS_CACHE_HEADERS },
  );
}
