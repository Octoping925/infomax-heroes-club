import { round } from "es-toolkit";
import { buildPlayedAtYearFilter } from "@/app/api/stats/utils/query";
import {
  buildWinRateStatsFromCounts,
  calculateWinRate,
  compareRateDesc,
  createResultCounts,
  NEUTRAL_WIN_RATE,
  updateCountsByResult,
} from "@/domain/hots/service/record-stats";
import { rankHeroMaps } from "@/app/tier/rank-hero-maps";
import type { GameMap, GameResult, Hero } from "@/domain/hots/models";
import { createHeroMetaDailyStore } from "@/domain/hots/repositories/hero-meta-snapshot";
import { gradeHeroStats } from "@/domain/hots/service/hero-meta/hero-meta-tier";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  getHeroNameKo,
  getHeroRole,
  getMapNameKo,
  getRoleNameKo,
  requireHeroParam,
  requireMapParam,
} from "./resolvers";
import type {
  CoachHeroIntelResponse,
  CoachHeroMapStat,
  CoachHeroMatchupStat,
  CoachHeroPlayerStat,
  CoachHeroSynergyStat,
} from "./types";

const MAX_EDGE_LIST = 8;
const MAX_PLAYERS = 12;

export interface CoachHeroIntelInput {
  readonly hero: string;
  readonly map?: string | null;
  readonly year?: number;
  readonly minGames?: number;
}

export async function getCoachHeroIntel(
  prisma: PrismaClient,
  input: CoachHeroIntelInput,
): Promise<CoachHeroIntelResponse> {
  const hero = requireHeroParam(input.hero);
  const mapFilter = input.map ? requireMapParam(input.map) : null;
  const playedAt = buildPlayedAtYearFilter(input.year);
  const minGames = Math.min(Math.max(input.minGames ?? 2, 1), 100);
  const role = getHeroRole(hero);

  const [games, metaSnapshot] = await Promise.all([
    prisma.game.findMany({
      where: {
        ...(mapFilter ? { map: mapFilter } : {}),
        ...(playedAt ? { match: { playedAt } } : {}),
      },
      orderBy: [{ match: { playedAt: "desc" } }],
      select: {
        map: true,
        match: {
          select: {
            playedAt: true,
          },
        },
        teams: {
          select: {
            teamNumber: true,
            result: true,
            bans: {
              select: {
                hero: true,
              },
            },
            members: {
              select: {
                hero: true,
                dpm: true,
                deaths: true,
                player: {
                  select: {
                    nickname: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    createHeroMetaDailyStore(prisma)
      .get("all")
      .catch(() => null),
  ]);

  const totalGamesInScope = games.length;
  const overallCounts = createResultCounts();
  let banCount = 0;

  const overallByHero = new Map<Hero, ReturnType<typeof createResultCounts>>();
  const mapCounts = new Map<GameMap, ReturnType<typeof createResultCounts>>();
  const playerAccMap = new Map<
    string,
    {
      counts: ReturnType<typeof createResultCounts>;
      totalDpm: number;
      totalDeaths: number;
      lastPlayedAt: Date | null;
    }
  >();
  const allyCounts = new Map<Hero, ReturnType<typeof createResultCounts>>();
  const opponentCounts = new Map<Hero, ReturnType<typeof createResultCounts>>();

  for (const game of games) {
    const gameMap = game.map as GameMap;
    const playedAtDate = game.match.playedAt;

    for (const team of game.teams) {
      const result = team.result as GameResult;

      for (const ban of team.bans) {
        if (ban.hero === hero) {
          banCount += 1;
        }
      }

      for (const member of team.members) {
        const h = member.hero as Hero;
        const hCounts = overallByHero.get(h) ?? createResultCounts();
        updateCountsByResult(hCounts, result);
        overallByHero.set(h, hCounts);
      }

      const heroMember = team.members.find((member) => member.hero === hero);
      if (!heroMember) continue;

      updateCountsByResult(overallCounts, result);

      const perMap = mapCounts.get(gameMap) ?? createResultCounts();
      updateCountsByResult(perMap, result);
      mapCounts.set(gameMap, perMap);

      const nickname = heroMember.player.nickname;
      const pAcc = playerAccMap.get(nickname) ?? {
        counts: createResultCounts(),
        totalDpm: 0,
        totalDeaths: 0,
        lastPlayedAt: null,
      };
      updateCountsByResult(pAcc.counts, result);
      pAcc.totalDpm += heroMember.dpm;
      pAcc.totalDeaths += heroMember.deaths;
      if (!pAcc.lastPlayedAt || playedAtDate > pAcc.lastPlayedAt) {
        pAcc.lastPlayedAt = playedAtDate;
      }
      playerAccMap.set(nickname, pAcc);

      for (const ally of team.members) {
        const allyHero = ally.hero as Hero;
        if (allyHero === hero) continue;
        const aCounts = allyCounts.get(allyHero) ?? createResultCounts();
        updateCountsByResult(aCounts, result);
        allyCounts.set(allyHero, aCounts);
      }

      const enemyTeam = game.teams.find((other) => other.teamNumber !== team.teamNumber);
      if (enemyTeam) {
        for (const opponent of enemyTeam.members) {
          const oppHero = opponent.hero as Hero;
          const oCounts = opponentCounts.get(oppHero) ?? createResultCounts();
          updateCountsByResult(oCounts, result);
          opponentCounts.set(oppHero, oCounts);
        }
      }
    }
  }

  const overallStats = buildWinRateStatsFromCounts(overallCounts);
  const baseWinRate = overallStats.winRate ?? NEUTRAL_WIN_RATE;

  const players: CoachHeroPlayerStat[] = Array.from(playerAccMap.entries(), ([nickname, acc]) => {
    const stats = buildWinRateStatsFromCounts(acc.counts);
    return {
      nickname,
      avgDpm: stats.totalGames > 0 ? round(acc.totalDpm / stats.totalGames, 1) : 0,
      avgDeaths: stats.totalGames > 0 ? round(acc.totalDeaths / stats.totalGames, 1) : 0,
      lastPlayedAt: acc.lastPlayedAt?.toISOString() ?? null,
      ...stats,
    };
  })
    .toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate))
    .slice(0, MAX_PLAYERS);

  const mapPerformance: CoachHeroMapStat[] = Array.from(mapCounts.entries(), ([map, counts]) => ({
    map,
    mapNameKo: getMapNameKo(map),
    ...buildWinRateStatsFromCounts(counts),
  })).toSorted((left, right) => right.totalGames - left.totalGames || compareRateDesc(left.winRate, right.winRate));

  const synergyRows: CoachHeroSynergyStat[] = Array.from(allyCounts.entries(), ([allyHero, counts]) => {
    const stats = buildWinRateStatsFromCounts(counts);
    const allyCountsOverall = overallByHero.get(allyHero);
    const allyBase = (allyCountsOverall && calculateWinRate(allyCountsOverall)) ?? NEUTRAL_WIN_RATE;
    const synergyLift = round((stats.winRate ?? NEUTRAL_WIN_RATE) - (baseWinRate + allyBase) / 2, 1);
    return {
      allyHero,
      allyHeroNameKo: getHeroNameKo(allyHero),
      games: stats.totalGames,
      wins: stats.wins,
      losses: stats.losses,
      winRate: stats.winRate,
      synergyLift,
    };
  }).filter((item) => item.games >= minGames);

  const bestSynergies = synergyRows
    .filter((item) => item.synergyLift > 0)
    .toSorted((left, right) => right.synergyLift - left.synergyLift || right.games - left.games)
    .slice(0, MAX_EDGE_LIST);

  const worstSynergies = synergyRows
    .filter((item) => item.synergyLift < 0)
    .toSorted((left, right) => left.synergyLift - right.synergyLift || right.games - left.games)
    .slice(0, MAX_EDGE_LIST);

  const matchupRows: CoachHeroMatchupStat[] = Array.from(opponentCounts.entries(), ([opponentHero, counts]) => {
    const stats = buildWinRateStatsFromCounts(counts);
    return {
      opponentHero,
      opponentHeroNameKo: getHeroNameKo(opponentHero),
      games: stats.totalGames,
      wins: stats.wins,
      losses: stats.losses,
      winRate: stats.winRate,
      deltaPercentPoint: round((stats.winRate ?? NEUTRAL_WIN_RATE) - baseWinRate, 1),
    };
  }).filter((item) => item.games >= minGames);

  const counters = matchupRows
    .filter((item) => item.deltaPercentPoint < 0)
    .toSorted((left, right) => left.deltaPercentPoint - right.deltaPercentPoint || right.games - left.games)
    .slice(0, MAX_EDGE_LIST);

  const strongAgainst = matchupRows
    .filter((item) => item.deltaPercentPoint > 0)
    .toSorted((left, right) => right.deltaPercentPoint - left.deltaPercentPoint || right.games - left.games)
    .slice(0, MAX_EDGE_LIST);

  const publicMeta = resolveHeroPublicMeta(hero, metaSnapshot);

  return {
    generatedAt: new Date().toISOString(),
    year: input.year ?? null,
    mapFilter: mapFilter ? { map: mapFilter, mapNameKo: getMapNameKo(mapFilter) } : null,
    hero,
    heroNameKo: getHeroNameKo(hero),
    role,
    roleNameKo: getRoleNameKo(role),
    scrimOverall: {
      ...overallStats,
      pickRate: totalGamesInScope > 0 ? round((overallStats.totalGames / totalGamesInScope) * 100, 1) : 0,
      banCount,
      banRate: totalGamesInScope > 0 ? round((banCount / totalGamesInScope) * 100, 1) : 0,
    },
    players,
    mapPerformance,
    bestSynergies,
    worstSynergies,
    counters,
    strongAgainst,
    publicMeta,
  };
}

function resolveHeroPublicMeta(
  hero: Hero,
  snapshot: Awaited<ReturnType<ReturnType<typeof createHeroMetaDailyStore>["get"]>>,
): CoachHeroIntelResponse["publicMeta"] {
  const overallRow = snapshot?.stats ? (gradeHeroStats(snapshot.stats).find((row) => row.hero === hero) ?? null) : null;
  const bestMaps = snapshot?.mapStats
    ? rankHeroMaps(snapshot.mapStats, hero)
        .slice(0, 5)
        .map((row) => ({
          map: row.map,
          mapNameKo: getMapNameKo(row.map),
          tier: row.tier,
          winRate: round(row.winRate, 1),
        }))
    : [];

  return {
    patch: snapshot?.mapPatch ?? snapshot?.patch ?? null,
    overallTier: overallRow?.tier ?? null,
    overallWinRate: overallRow ? round(overallRow.winRate, 1) : null,
    overallBanRate:
      overallRow?.banRate !== null && overallRow?.banRate !== undefined ? round(overallRow.banRate, 1) : null,
    bestMaps,
  };
}
