import { calculateGameResult } from "@/domain/hots/service/match/common";
import { TeamComposerResponse, TeamingPairStatResponse, TeamingWindowStats } from "@/app/api/stats/types";
import { fetchPlayerMap } from "@/app/api/stats/utils/player";
import { prisma } from "@/config/prisma";
import { HeroRole, GameResult } from "@/domain/hots/models";
import { maxBy, round } from "es-toolkit";
import { NextResponse } from "next/server";
import {
  buildWinRateStatsFromCounts,
  createResultCounts,
  ResultCounts,
  updateCountsByResult,
} from "@/app/api/stats/utils/stats";
import { buildPlayedAtYearFilter, parseYearParam } from "@/app/api/stats/utils/query";

const RECENT_MATCH_COUNT = 6;
const ROLE_ORDER = Object.values(HeroRole);

type PairWindowCounter = {
  encounterMatches: number;
  sameTeamMatches: number;
  sameTeamCounts: ResultCounts;
};

type PairHeadToHeadCounter = {
  matches: number;
  playerAWins: number;
  playerBWins: number;
  draws: number;
};

type PairCounter = {
  allTime: PairWindowCounter;
  recent6: PairWindowCounter;
  headToHead: PairHeadToHeadCounter;
};

type PairTeam = {
  readonly playerIds: ReadonlyArray<string>;
  readonly result: GameResult;
};

type MatchResultCounter = {
  wins: number;
  losses: number;
  draws: number;
  total: number;
};

/**
 * 팀 편성 도우미 데이터 조회
 * GET /api/stats/team-composer
 */
export async function GET(request: Request): Promise<NextResponse<TeamComposerResponse>> {
  const year = parseYearParam(new URL(request.url).searchParams.get("year"));
  const playedAt = buildPlayedAtYearFilter(year);
  const [playerMap, matches, roleRows] = await Promise.all([
    fetchPlayerMap(),
    prisma.match.findMany({
      where: playedAt
        ? {
            playedAt,
          }
        : undefined,
      orderBy: [{ playedAt: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        type: true,
        winnerTeamNumber: true,
        teams: {
          orderBy: {
            teamNumber: "asc",
          },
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
    }),
    prisma.gameTeamMember.groupBy({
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
    }),
  ]);

  const pairStats = new Map<string, PairCounter>();
  const totalMatchCountByPlayer = new Map<string, number>();
  const allTimeResultByPlayer = new Map<string, MatchResultCounter>();
  const recentResultByPlayer = new Map<string, MatchResultCounter>();
  const lunchResultByPlayer = new Map<string, MatchResultCounter>();
  const dinnerResultByPlayer = new Map<string, MatchResultCounter>();
  const recentUsedCountByPlayer = new Map<string, number>();

  for (const match of matches) {
    const pairTeams = toPairTeams(match);
    accumulatePairStats(pairTeams, "allTime", pairStats);
    accumulateHeadToHeadStats(pairTeams, pairStats);

    const uniquePlayerIds = new Set(match.teams.flatMap((team) => team.members.map((member) => member.playerId)));
    for (const playerId of uniquePlayerIds) {
      totalMatchCountByPlayer.set(playerId, (totalMatchCountByPlayer.get(playerId) ?? 0) + 1);
    }

    for (const team of match.teams) {
      const result = calculateGameResult(team.teamNumber, match.winnerTeamNumber);
      for (const member of team.members) {
        updateMatchResultCounter(allTimeResultByPlayer, member.playerId, result);
        if (match.type === "LUNCH") {
          updateMatchResultCounter(lunchResultByPlayer, member.playerId, result);
        } else if (match.type === "DINNER") {
          updateMatchResultCounter(dinnerResultByPlayer, member.playerId, result);
        }

        const used = recentUsedCountByPlayer.get(member.playerId) ?? 0;
        if (used < RECENT_MATCH_COUNT) {
          updateMatchResultCounter(recentResultByPlayer, member.playerId, result);
          recentUsedCountByPlayer.set(member.playerId, used + 1);
        }
      }
    }
  }

  for (const recentMatch of matches.slice(0, RECENT_MATCH_COUNT)) {
    accumulatePairStats(toPairTeams(recentMatch), "recent6", pairStats);
  }

  const roleCountByPlayer = new Map<string, Map<HeroRole, number>>();
  for (const row of roleRows) {
    const perPlayer = roleCountByPlayer.get(row.playerId) ?? new Map<HeroRole, number>();
    perPlayer.set(row.position as HeroRole, row._count._all);
    roleCountByPlayer.set(row.playerId, perPlayer);
  }

  const players = Array.from(playerMap.values())
    .toSorted((a, b) => a.nickname.localeCompare(b.nickname))
    .map((player) => {
      const perRoleCount = roleCountByPlayer.get(player.id) ?? new Map<HeroRole, number>();
      const totalGames = perRoleCount.values().reduce((sum, count) => sum + count, 0);

      const roleStats = ROLE_ORDER.map((role) => {
        const games = perRoleCount.get(role) ?? 0;
        const rate = totalGames > 0 ? round((games / totalGames) * 100, 1) : 0;
        return { role, games, rate };
      });

      const primaryRole = maxBy(roleStats, (it) => it.games)!;
      const flexibility = roleStats.filter((role) => role.games >= 3 || role.rate >= 20).length;

      return {
        playerId: player.id,
        playerName: player.name,
        playerNickname: player.nickname,
        withdrawnAt: player.withdrawnAt ? player.withdrawnAt.toISOString() : null,
        totalMatches: totalMatchCountByPlayer.get(player.id) ?? 0,
        allTimeWinRate: calculateWinRate(allTimeResultByPlayer.get(player.id)),
        recentWinRate: calculateWinRate(recentResultByPlayer.get(player.id)),
        recentGames: recentResultByPlayer.get(player.id)?.total ?? 0,
        lunchWinRate: calculateWinRate(lunchResultByPlayer.get(player.id)),
        lunchMatches: lunchResultByPlayer.get(player.id)?.total ?? 0,
        dinnerWinRate: calculateWinRate(dinnerResultByPlayer.get(player.id)),
        dinnerMatches: dinnerResultByPlayer.get(player.id)?.total ?? 0,
        primaryRole: primaryRole.games > 0 ? primaryRole.role : null,
        flexibility,
        roleStats,
      };
    });

  const pairs = Array.from(pairStats.entries(), ([key, value]) => {
    const [playerAId, playerBId] = key.split("|");
    const allTime = toWindowStats(value.allTime);
    const recent6 = toWindowStats(value.recent6);

    return {
      playerAId,
      playerBId,
      allTime,
      recent6,
      headToHead: {
        matches: value.headToHead.matches,
        playerAWins: value.headToHead.playerAWins,
        playerBWins: value.headToHead.playerBWins,
        draws: value.headToHead.draws,
      },
    } satisfies TeamingPairStatResponse;
  }).toSorted((a, b) => {
    if (a.playerAId !== b.playerAId) return a.playerAId.localeCompare(b.playerAId);
    return a.playerBId.localeCompare(b.playerBId);
  });

  const defaultCandidateIds = matches[0]
    ? Array.from(new Set(matches[0].teams.flatMap((team) => team.members.map((member) => member.playerId)))).filter(
        (playerId) => (playerMap.get(playerId)?.withdrawnAt ?? null) === null,
      )
    : [];

  return NextResponse.json(
    {
      generatedAt: new Date().toISOString(),
      recentMatchCount: RECENT_MATCH_COUNT,
      defaultCandidateIds,
      players,
      pairs,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}

function toPairTeams(match: {
  readonly winnerTeamNumber: number | null;
  readonly teams: ReadonlyArray<{
    readonly teamNumber: number;
    readonly members: ReadonlyArray<{ readonly playerId: string }>;
  }>;
}): PairTeam[] {
  return match.teams.map((team) => ({
    playerIds: team.members.map((member) => member.playerId),
    result: calculateGameResult(team.teamNumber, match.winnerTeamNumber),
  }));
}

function accumulatePairStats(
  teams: ReadonlyArray<PairTeam>,
  window: "allTime" | "recent6",
  pairStats: Map<string, PairCounter>,
) {
  const uniquePlayers = Array.from(new Set(teams.flatMap((team) => team.playerIds)));

  for (let i = 0; i < uniquePlayers.length; i += 1) {
    for (let j = i + 1; j < uniquePlayers.length; j += 1) {
      const key = toPairKey(uniquePlayers[i], uniquePlayers[j]);
      const counter = ensurePairCounter(pairStats, key);
      counter[window].encounterMatches += 1;
    }
  }

  for (const team of teams) {
    const uniqueTeam = Array.from(new Set(team.playerIds));
    for (let i = 0; i < uniqueTeam.length; i += 1) {
      for (let j = i + 1; j < uniqueTeam.length; j += 1) {
        const key = toPairKey(uniqueTeam[i], uniqueTeam[j]);
        const counter = ensurePairCounter(pairStats, key);
        counter[window].sameTeamMatches += 1;
        updateCountsByResult(counter[window].sameTeamCounts, team.result);
      }
    }
  }
}

function accumulateHeadToHeadStats(teams: ReadonlyArray<PairTeam>, pairStats: Map<string, PairCounter>) {
  if (teams.length < 2) return;

  for (let t1 = 0; t1 < teams.length; t1 += 1) {
    for (let t2 = t1 + 1; t2 < teams.length; t2 += 1) {
      const team1 = teams[t1];
      const team2 = teams[t2];
      const unique1 = Array.from(new Set(team1.playerIds));
      const unique2 = Array.from(new Set(team2.playerIds));

      for (const id1 of unique1) {
        for (const id2 of unique2) {
          if (id1 === id2) continue;
          const isId1First = id1 < id2;
          const key = isId1First ? `${id1}|${id2}` : `${id2}|${id1}`;
          const counter = ensurePairCounter(pairStats, key);
          counter.headToHead.matches += 1;

          const firstResult = isId1First ? team1.result : team2.result;
          if (firstResult === GameResult.WIN) {
            counter.headToHead.playerAWins += 1;
          } else if (firstResult === GameResult.LOSE) {
            counter.headToHead.playerBWins += 1;
          } else {
            counter.headToHead.draws += 1;
          }
        }
      }
    }
  }
}

function toPairKey(playerAId: string, playerBId: string): string {
  return playerAId < playerBId ? `${playerAId}|${playerBId}` : `${playerBId}|${playerAId}`;
}

function ensurePairCounter(pairStats: Map<string, PairCounter>, key: string): PairCounter {
  const existing = pairStats.get(key);
  if (existing) {
    return existing;
  }

  const created: PairCounter = {
    allTime: { encounterMatches: 0, sameTeamMatches: 0, sameTeamCounts: createResultCounts() },
    recent6: { encounterMatches: 0, sameTeamMatches: 0, sameTeamCounts: createResultCounts() },
    headToHead: { matches: 0, playerAWins: 0, playerBWins: 0, draws: 0 },
  };
  pairStats.set(key, created);
  return created;
}

function toWindowStats(counter: PairWindowCounter): TeamingWindowStats {
  const sameTeamRate =
    counter.encounterMatches > 0 ? round((counter.sameTeamMatches / counter.encounterMatches) * 100, 1) : 0;
  const sameTeamStats = buildWinRateStatsFromCounts(counter.sameTeamCounts);

  return {
    encounterMatches: counter.encounterMatches,
    sameTeamMatches: counter.sameTeamMatches,
    sameTeamRate,
    sameTeamWins: sameTeamStats.wins,
    sameTeamLosses: sameTeamStats.losses,
    sameTeamDraws: sameTeamStats.draws,
    sameTeamWinRate: sameTeamStats.winRate,
  };
}

function updateMatchResultCounter(
  resultByPlayer: Map<string, MatchResultCounter>,
  playerId: string,
  result: GameResult,
) {
  const counter = resultByPlayer.get(playerId) ?? {
    wins: 0,
    losses: 0,
    draws: 0,
    total: 0,
  };

  updateCountsByResult(counter, result);
  counter.total += 1;

  resultByPlayer.set(playerId, counter);
}

function calculateWinRate(counter: MatchResultCounter | undefined): number {
  if (!counter || counter.total === 0) return 0;
  return round((counter.wins / counter.total) * 100, 1);
}
