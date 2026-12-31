import { calculateGameResult } from "@/domain/hots/service/match/common";
import { NextResponse } from "next/server";
import { prisma } from "@/config/prisma";
import { PlayerOverallWinRateResponse } from "@/app/api/stats/types";
import { fetchPlayerMap } from "../../utils/player";
import {
  buildWinRateStatsFromCounts,
  createResultCounts,
  createResultStreak,
  ResultCounts,
  ResultStreak,
  updateCountsByResult,
  updateStreakByResult,
} from "@/domain/hots/service/record-stats";
import { buildPlayedAtYearFilter, parseYearParam, STATS_CACHE_HEADERS } from "@/app/api/stats/utils/query";

type PlayerAccumulator = {
  readonly playerId: string;
  readonly playerName: string;
  readonly playerNickname: string;
  readonly matchStats: ResultCounts;
  readonly gameStats: ResultCounts;
  readonly matchStreak: ResultStreak;
};

export async function GET(request: Request): Promise<NextResponse<ReadonlyArray<PlayerOverallWinRateResponse>>> {
  const year = parseYearParam(new URL(request.url).searchParams.get("year"));
  const playedAt = buildPlayedAtYearFilter(year);
  const [playerMap, matchMemberships, gameMemberships] = await Promise.all([
    fetchPlayerMap(),
    prisma.matchTeamMember.findMany({
      where: playedAt
        ? {
            matchTeam: {
              match: {
                playedAt,
              },
            },
          }
        : undefined,
      // 연승/연패 계산을 위해 내전을 시간순으로 순회한다
      orderBy: [{ matchTeam: { match: { playedAt: "asc" } } }, { matchTeam: { match: { createdAt: "asc" } } }],
      select: {
        playerId: true,
        matchTeam: {
          select: {
            teamNumber: true,
            match: {
              select: {
                winnerTeamNumber: true,
              },
            },
          },
        },
      },
    }),
    prisma.gameTeamMember.findMany({
      where: playedAt
        ? {
            gameTeam: {
              game: {
                match: {
                  playedAt,
                },
              },
            },
          }
        : undefined,
      select: {
        playerId: true,
        gameTeam: {
          select: {
            result: true,
          },
        },
      },
    }),
  ]);

  const accumulator = new Map<string, PlayerAccumulator>();

  const getOrCreate = (playerId: string, playerName: string, playerNickname: string): PlayerAccumulator => {
    const existing = accumulator.get(playerId);
    if (existing) {
      return existing;
    }
    const created: PlayerAccumulator = {
      playerId,
      playerName,
      playerNickname,
      matchStats: createResultCounts(),
      gameStats: createResultCounts(),
      matchStreak: createResultStreak(),
    };
    accumulator.set(playerId, created);
    return created;
  };

  for (const membership of matchMemberships) {
    const playerInfo = playerMap.get(membership.playerId);
    if (!playerInfo) {
      continue;
    }
    const entry = getOrCreate(membership.playerId, playerInfo.name, playerInfo.nickname);

    const winner = membership.matchTeam.match.winnerTeamNumber;
    const result = calculateGameResult(membership.matchTeam.teamNumber, winner);
    updateCountsByResult(entry.matchStats, result);
    updateStreakByResult(entry.matchStreak, result);
  }

  for (const membership of gameMemberships) {
    const playerInfo = playerMap.get(membership.playerId);
    if (!playerInfo) {
      continue;
    }
    const entry = getOrCreate(membership.playerId, playerInfo.name, playerInfo.nickname);

    updateCountsByResult(entry.gameStats, membership.gameTeam.result);
  }

  const response: PlayerOverallWinRateResponse[] = accumulator
    .values()
    .map((entry) => ({
      playerId: entry.playerId,
      playerName: entry.playerName,
      playerNickname: entry.playerNickname,
      matchStats: buildWinRateStatsFromCounts(entry.matchStats),
      gameStats: buildWinRateStatsFromCounts(entry.gameStats),
      matchStreak: entry.matchStreak,
    }))
    .filter((entry) => entry.matchStats.totalGames > 0 || entry.gameStats.totalGames > 0)
    .toArray();

  return NextResponse.json(response, { headers: STATS_CACHE_HEADERS });
}
