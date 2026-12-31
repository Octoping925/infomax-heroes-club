import type { DuoOrderMode, DuoSortMode, FantasyDuoWinRateResponse, RecentResultChar } from "@/app/api/stats/types";
import {
  buildPlayedAtYearFilter,
  parseClampedIntegerParam,
  parseEnumParam,
  parseYearParam,
  STATS_CACHE_HEADERS,
} from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateTotalGames,
  compareRateAsc,
  compareRateDesc,
  createResultCounts,
  NEUTRAL_WIN_RATE,
  type ResultCounts,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { calculateConservativeWinRateScore } from "@/app/stats/utils/conservative-win-rate";
import { prisma } from "@/config/prisma";
import { GameResult, type HeroRole } from "@/domain/hots/models";
import { calculateGameResult } from "@/domain/hots/service/match/common";
import { round } from "es-toolkit";
import { NextResponse } from "next/server";
import { fetchPlayerMap } from "../../utils/player";

type DuoAccumulator = {
  readonly playerA: {
    readonly playerId: string;
    readonly playerName: string;
    readonly playerNickname: string;
  };
  readonly playerB: {
    readonly playerId: string;
    readonly playerName: string;
    readonly playerNickname: string;
  };
  wins: number;
  losses: number;
  draws: number;
  recent5: RecentResultChar[];
};

const DEFAULT_LIMIT = 200;
const DEFAULT_MIN_MATCHES = 3;
const DEFAULT_MIN_GAMES = 5;
const MAX_LIMIT = 500;

/**
 * '환상의 듀오 / 지옥의 듀오' - 같은 팀 2인 조합 승률 · 시너지 리프트 랭킹 조회
 * GET /api/stats/players/fantasy-duo?unit=match|game&minCount=5&limit=200&sort=conservative&order=best
 */
export async function GET(req: Request): Promise<NextResponse<FantasyDuoWinRateResponse[]>> {
  const { limit, minCount, unit, year, sort, order } = parseQueryParams(req.url);

  const [{ duoMap, individualMap }, primaryRoleMap] = await Promise.all([
    unit === "game" ? calculateDuoStatsByGame(year) : calculateDuoStatsByMatch(year),
    fetchPrimaryRoleByPlayer(year),
  ]);

  const items = Array.from(duoMap.values())
    .map((acc) => {
      const stats = buildWinRateStatsFromCounts(acc);
      const totalGames = calculateTotalGames(acc);
      const playerAWinRate = getIndividualWinRate(individualMap.get(acc.playerA.playerId));
      const playerBWinRate = getIndividualWinRate(individualMap.get(acc.playerB.playerId));
      const expectedWinRate = round((playerAWinRate + playerBWinRate) / 2, 1);
      const synergyLift = round((stats.winRate ?? NEUTRAL_WIN_RATE) - expectedWinRate, 1);

      const conservativeScore = round(
        order === "worst"
          ? calculateConservativeWinRateScore(
              {
                totalGames,
                wins: stats.losses,
                losses: stats.wins,
                draws: stats.draws,
              },
              { priorGamesK: unit === "match" ? 6 : 12 },
            )
          : calculateConservativeWinRateScore(stats, { priorGamesK: unit === "match" ? 6 : 12 }),
        1,
      );

      return {
        playerA: {
          ...acc.playerA,
          primaryRole: primaryRoleMap.get(acc.playerA.playerId) ?? null,
          individualWinRate: playerAWinRate,
        },
        playerB: {
          ...acc.playerB,
          primaryRole: primaryRoleMap.get(acc.playerB.playerId) ?? null,
          individualWinRate: playerBWinRate,
        },
        totalGames,
        wins: stats.wins,
        losses: stats.losses,
        draws: stats.draws,
        winRate: stats.winRate,
        expectedWinRate,
        synergyLift,
        conservativeScore,
        recent5: acc.recent5,
      } satisfies FantasyDuoWinRateResponse;
    })
    .filter((item) => item.totalGames >= minCount)
    .toSorted((a, b) => compareDuoItems(a, b, sort, order))
    .slice(0, limit);

  return NextResponse.json(items, { headers: STATS_CACHE_HEADERS });
}

type UnitType = "match" | "game";

function parseQueryParams(url: string): {
  readonly limit: number;
  readonly minCount: number;
  readonly unit: UnitType;
  readonly year?: number;
  readonly sort: DuoSortMode;
  readonly order: DuoOrderMode;
} {
  const { searchParams } = new URL(url);
  const unit = parseEnumParam(searchParams, "unit", ["match", "game"], "match");
  const sort = parseEnumParam(searchParams, "sort", ["conservative", "winRate", "synergy", "games"], "conservative");
  const order = parseEnumParam(searchParams, "order", ["best", "worst"], "best");
  const year = parseYearParam(searchParams.get("year"));
  const limit = parseClampedIntegerParam(searchParams, {
    keys: ["limit"],
    min: 1,
    max: MAX_LIMIT,
    fallback: DEFAULT_LIMIT,
  });
  const defaultMinCount = unit === "match" ? DEFAULT_MIN_MATCHES : DEFAULT_MIN_GAMES;
  const minCount = parseClampedIntegerParam(searchParams, {
    keys: ["minCount", "minGames"],
    min: 1,
    max: 10_000,
    fallback: defaultMinCount,
  });

  return { limit, minCount, unit, year, sort, order };
}

function compareDuoItems(
  a: FantasyDuoWinRateResponse,
  b: FantasyDuoWinRateResponse,
  sort: DuoSortMode,
  order: DuoOrderMode,
): number {
  const dir = order === "worst" ? -1 : 1;
  const compareWinRate = (order === "worst" ? compareRateAsc : compareRateDesc)(a.winRate, b.winRate);

  if (sort === "games") {
    return b.totalGames - a.totalGames || compareWinRate;
  }
  if (sort === "synergy") {
    return (b.synergyLift - a.synergyLift) * dir || b.totalGames - a.totalGames;
  }
  if (sort === "winRate") {
    return compareWinRate || b.totalGames - a.totalGames;
  }
  // conservative: already oriented for best vs worst
  return b.conservativeScore - a.conservativeScore || compareWinRate || b.totalGames - a.totalGames;
}

function toRecentChar(result: GameResult): RecentResultChar {
  if (result === GameResult.WIN) return "W";
  if (result === GameResult.LOSE) return "L";
  return "D";
}

function getIndividualWinRate(counts: ResultCounts | undefined): number {
  return (counts && buildWinRateStatsFromCounts(counts).winRate) ?? NEUTRAL_WIN_RATE;
}

function buildDuoKey(playerIdA: string, playerIdB: string): string {
  return `${playerIdA}:${playerIdB}`;
}

function createAccumulator(input: {
  playerA: DuoAccumulator["playerA"];
  playerB: DuoAccumulator["playerB"];
}): DuoAccumulator {
  return {
    playerA: input.playerA,
    playerB: input.playerB,
    wins: 0,
    losses: 0,
    draws: 0,
    recent5: [],
  };
}

async function fetchPrimaryRoleByPlayer(year?: number): Promise<Map<string, HeroRole>> {
  const playedAt = buildPlayedAtYearFilter(year);
  const rows = await prisma.gameTeamMember.groupBy({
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
    by: ["playerId", "position"],
    _count: {
      _all: true,
    },
  });

  const bestByPlayer = new Map<string, { role: HeroRole; count: number }>();
  for (const row of rows) {
    const count = row._count._all;
    const prev = bestByPlayer.get(row.playerId);
    if (!prev || count > prev.count) {
      bestByPlayer.set(row.playerId, { role: row.position as HeroRole, count });
    }
  }

  return new Map(Array.from(bestByPlayer.entries(), ([playerId, info]) => [playerId, info.role]));
}

async function calculateDuoStatsByMatch(year?: number): Promise<{
  duoMap: Map<string, DuoAccumulator>;
  individualMap: Map<string, ResultCounts>;
}> {
  const playedAt = buildPlayedAtYearFilter(year);
  const [playerMap, matchTeams] = await Promise.all([
    fetchPlayerMap(),
    prisma.matchTeam.findMany({
      where: playedAt
        ? {
            match: {
              playedAt,
            },
          }
        : undefined,
      orderBy: [{ match: { playedAt: "desc" } }, { match: { createdAt: "desc" } }],
      select: {
        teamNumber: true,
        match: {
          select: {
            winnerTeamNumber: true,
          },
        },
        members: {
          select: {
            playerId: true,
          },
        },
      },
    }),
  ]);

  const duoMap = new Map<string, DuoAccumulator>();
  const individualMap = new Map<string, ResultCounts>();

  for (const matchTeam of matchTeams) {
    const players = matchTeam.members
      .map((m) => playerMap.get(m.playerId))
      .filter((player): player is NonNullable<typeof player> => Boolean(player))
      .sort((a, b) => a.id.localeCompare(b.id));

    const result = calculateGameResult(matchTeam.teamNumber, matchTeam.match.winnerTeamNumber);

    for (const player of players) {
      const counts = individualMap.get(player.id) ?? createResultCounts();
      updateCountsByResult(counts, result);
      individualMap.set(player.id, counts);
    }

    if (players.length < 2) {
      continue;
    }

    for (let i = 0; i < players.length - 1; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const playerA = players[i];
        const playerB = players[j];
        if (!playerA || !playerB) continue;

        const duoKey = buildDuoKey(playerA.id, playerB.id);
        const current =
          duoMap.get(duoKey) ??
          createAccumulator({
            playerA: {
              playerId: playerA.id,
              playerName: playerA.name,
              playerNickname: playerA.nickname,
            },
            playerB: {
              playerId: playerB.id,
              playerName: playerB.name,
              playerNickname: playerB.nickname,
            },
          });

        updateCountsByResult(current, result);
        if (current.recent5.length < 5) {
          current.recent5.push(toRecentChar(result));
        }
        duoMap.set(duoKey, current);
      }
    }
  }

  return { duoMap, individualMap };
}

async function calculateDuoStatsByGame(year?: number): Promise<{
  duoMap: Map<string, DuoAccumulator>;
  individualMap: Map<string, ResultCounts>;
}> {
  const playedAt = buildPlayedAtYearFilter(year);
  const [playerMap, gameTeams] = await Promise.all([
    fetchPlayerMap(),
    prisma.gameTeam.findMany({
      where: playedAt
        ? {
            game: {
              match: {
                playedAt,
              },
            },
          }
        : undefined,
      orderBy: [{ game: { match: { playedAt: "desc" } } }, { game: { gameNumber: "desc" } }],
      select: {
        result: true,
        members: {
          select: {
            playerId: true,
          },
        },
      },
    }),
  ]);

  const duoMap = new Map<string, DuoAccumulator>();
  const individualMap = new Map<string, ResultCounts>();

  for (const gameTeam of gameTeams) {
    const players = gameTeam.members
      .map((m) => playerMap.get(m.playerId))
      .filter((player): player is NonNullable<typeof player> => Boolean(player))
      .sort((a, b) => a.id.localeCompare(b.id));

    const result = gameTeam.result;

    for (const player of players) {
      const counts = individualMap.get(player.id) ?? createResultCounts();
      updateCountsByResult(counts, result);
      individualMap.set(player.id, counts);
    }

    if (players.length < 2) {
      continue;
    }

    for (let i = 0; i < players.length - 1; i++) {
      for (let j = i + 1; j < players.length; j++) {
        const playerA = players[i];
        const playerB = players[j];
        if (!playerA || !playerB) continue;

        const duoKey = buildDuoKey(playerA.id, playerB.id);
        const current =
          duoMap.get(duoKey) ??
          createAccumulator({
            playerA: {
              playerId: playerA.id,
              playerName: playerA.name,
              playerNickname: playerA.nickname,
            },
            playerB: {
              playerId: playerB.id,
              playerName: playerB.name,
              playerNickname: playerB.nickname,
            },
          });

        updateCountsByResult(current, result);
        if (current.recent5.length < 5) {
          current.recent5.push(toRecentChar(result));
        }
        duoMap.set(duoKey, current);
      }
    }
  }

  return { duoMap, individualMap };
}
